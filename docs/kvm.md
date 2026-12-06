# Server screen (KVM)

[Русский](kvm.ru.md) · **English**

Firmware 2.36 has no HTML5 console, only the Java client JViewer. So the panel runs it on its own side and shows it in the browser.

## How it works

```
browser (noVNC) ──WebSocket /api/kvm/vnc──▶ panel ──TCP──▶ x11vnc ── Xvfb :77 ── java JViewer ──7582──▶ BMC
```

1. On "Turn on screen" the panel logs in to the BMC web interface and fetches `/Java/jviewer.jnlp?EXTRNIP=<address>&JNLPSTR=JViewer`. The file holds the jar addresses, the main class and the arguments with a one-time KVM session key, so the file is fetched on every turn-on.
2. The `internal/kvm` package parses the file, downloads the jar from the same BMC (it does not go to other addresses), and unpacks the native Linux x86-64 libraries into `DATA_DIR/kvm/native`.
3. Three processes start: `Xvfb :77` (1280×1024), `java -cp … <main-class> <arguments>` and `x11vnc` on `127.0.0.1:5977` without a password. VNC does not listen outside; it lets in only the panel, after login.
4. The browser connects through `GET /api/kvm/vnc` (WebSocket, `binary` subprotocol), and the panel forwards the bytes to x11vnc.

If any of the processes exits, the panel stops the whole chain and shows an error with the tail of the Java output (`DATA_DIR/kvm/client.log`). If nobody has been connected to the screen for five minutes, the chain stops by itself: JViewer holds a KVM session on the BMC.

On the fake BMC (`BMC_FAKE=1`) `xclock` runs instead of JViewer, so the chain can be tested without a BMC.

## Keys and snapshot

Key combinations that the browser or the OS of the workstation intercepts are sent with the "Keys" button: Del, F2, F11, F12 and Esc while the server boots, Ctrl+Alt+F1…F3 and F7 for the Linux console, Alt+Tab, Alt+F4, Win, Ctrl+Shift+Esc and PrtSc for Windows. The set is in `web/src/features/console/keys.ts`: keys are pressed in order and released in reverse.

"Snapshot" saves a PNG of what noVNC shows, that is the server picture without the JViewer frame (if the JViewer menu is hidden). It is done in the browser; the panel server is not involved.

## Pasting text

Caps Lock is off both on the virtual screen and on the server: letter case is set by the person's keyboard. With the person's Caps Lock on, the browser sends capital letters; with it off, lowercase ones, and x11vnc adds Shift itself. Otherwise the case is applied twice, and with the person's Caps Lock off the server types capitals.

- x11vnc starts with `-skip_lockkeys`: pressing Caps Lock in the browser reaches neither the screen nor the server. Before, it toggled Caps Lock both for the person and on the server, and the states diverged.
- JViewer repeats the server indicators on its side: when Caps Lock is lit on the server (from a physical keyboard, after boot), it presses Caps Lock on the panel screen (`onKeybdLED`, through `java.awt.Robot`). With Caps Lock on the screen, JViewer gets "A" without Shift and loses the letter: only digits get through. Every 300 ms the panel checks the XKB state of the screen. If Lock stays on for more than 0.5 s, it presses Caps Lock itself (`xdotool`): JViewer passes the press to the server, and Caps Lock goes off both there and on the screen. If that does not help, Lock on the screen is cleared with an `XkbLatchLockState` request, without a key (`kvm/xkb.go`).

Keyboard input goes by physical keys. noVNC sends the character that the workstation layout produced, and with a Russian layout that is "ф", not "a". The server has an English layout, there is no key for Cyrillic there, and such presses were lost: only digits got through. So the panel replaces a non-Latin character with the character of the same key on the English layout, like an ordinary keyboard connected to the server: «ф» → «a», «Ф» (with Shift) → «A», «ж» → «;». There is no need to switch the layout on the workstation. The code is `web/src/features/console/layout.ts`, built into noVNC in `useVnc.ts`.

"Paste text" types the text on the server with key presses, one character at a time with a 25 ms pause: the BMC loses keys if it goes faster. Up to 4000 characters at a time. Only US keyboard characters are typed (Latin letters, digits, symbols); a line break is Enter, a tab is Tab: in BIOS and the Linux console the layout is English, so Cyrillic cannot be typed this way, and the window lists such characters in advance. x11vnc turns case and Shift symbols into key presses itself. The code is `web/src/features/console/text.ts`.

## Disk images

ISOs are uploaded to `DATA_DIR/media` (`PUT /api/media/{name}` with a raw body). JViewer sees this folder as an ordinary one: menu Media → Virtual Media Wizard → CD/DVD → Browse. The server gets the image as a USB drive.

## JViewer quirks in this firmware

Found on the first run on a BMC RD450x on 2026-12-04.

- **No main-class in the launch file.** The class is taken from the manifest of the first jar, as Java Web Start does.
- **Two jars:** `JViewer.jar` and `JViewer-SOC.jar`. The native Linux x86-64 library is listed twice (for `x86_64` and `amd64`); the panel takes it once.
- **Classes are run unpacked** (`DATA_DIR/kvm/classes`). JViewer looks up its translations by package: inside a jar it takes all classes in a row and fails with `IndexOutOfBoundsException` in `getSupportedLocales`, while in a folder it looks only at the needed package.
- **TLS 1.0 on port 7582.** The secure KVM port understands only TLS 1.0, Java 21 forbids it, and JViewer writes "Connection failed!". For the JViewer process the panel supplies its own `java.security` where TLS 1.0 is allowed and the other Java restrictions are kept. The rest of Java on the machine is unchanged.
- **Screen only.** By default the browser gets a single picture of the server: the JViewer menu, buttons and status line are cropped (the frame was measured by pixels: 59 at the top, 32 at the bottom, 1 on the left, 2 on the right). The "With JViewer menu" switch (`PUT /api/kvm/chrome`) shows the whole window: it is needed for Virtual Media and the keyboard layout.
- **ifconfig is required.** JViewer finds the network card address with `ifconfig -a`. Without it the client connects to the BMC (TLS on 7582, SESSION_ACCEPTED reply) but does not request video: the 800×600 window is black, the buttons are grey, the log is empty. So the installer installs `net-tools`, and the panel does not start the client without `ifconfig` and says so in the screen error.
- **First frame.** The frame counter in the JViewer header counts only changes, and on a still screen it is 0. So the panel also detects the first frame by the window: while there is no video it is 800×600, and with the first frame it adjusts to the server screen.
- **Picture size.** The JViewer window (1024×859 at a server resolution of 1024×768) is smaller than the virtual screen (2048×1600) and changes with the server resolution. Every 2 seconds the panel checks the window size (`xdotool`) and crops the x11vnc picture to it (`x11vnc -R clip:…`); noVNC stretches it over the whole area. The Xvfb screen itself is not made smaller: JViewer fits its window to the screen and then no longer grows.
- **One session per address.** If the client is cut off (panel restart), the BMC keeps the old session for about a minute, and a new start shows "Only one Virtual Console session is allowed…". Turn the screen off and on again after a minute.
- **Java with window support is required** (package `openjdk-21-jre`); the headless version is not enough: `HeadlessException`.

It works on OpenJDK 21. Attaching images through Virtual Media on a real server has not been tested yet.

## Black screen, "0 fps"

The client connected, the BMC answered "session accepted" (`IVTP_SESSION_ACCEPTED`), the client answered "connection complete" (`IVTP_CONNECTION_COMPLETE`), and then the BMC sends neither frames nor a "no signal" packet. The JViewer window stays 800×600.

It does not happen every time: on 2026-12-05 the same client with the same account got frames (2–3 per second) and then did not, in turn, both from the editor machine and from the panel container. No pattern by place, environment, number of cores or memory was found. It looks like session state inside the BMC: sometimes a new connection goes through.

So the panel restarts the client itself. If no frame arrives within 25 seconds of the start (`noFrames`), it stops the client, waits 20 seconds and starts it again with a fresh launch file, up to 3 attempts (`app/kvmretry.go`). Once frames flow, the watch stops; it also stops if the screen is turned off by hand. Each attempt is written to the panel audit log (`kvm.retry`). The interface shows the attempt number and reconnects to the new client by itself.

If the attempts do not help either:

1. Turn the screen off and on again after a couple of minutes.
2. Restart the BMC ("BMC: Identify LED and reboot"), wait 5 minutes, turn the screen on right away.
3. Check on the host that the console is on the built-in ASPEED: `cat /proc/fb` → `astdrmfb`, output `card0-VGA-1` is connected and enabled.
4. Restart the `ast` driver on the host (the console disappears for a second, VMs are not affected):
   `echo 0 > /sys/class/vtconsole/vtcon1/bind; modprobe -r ast; modprobe ast; echo 1 > /sys/class/vtconsole/vtcon1/bind`.

On 2026-12-04 we decided that video capture in the AST2400 chip had hung and only a power cycle would help. This was not confirmed: on 2026-12-05 frames started without a power cycle.

The sessions in `getsessioninfo.asp` (the BMC services page) are web interface logins, not the screen: they do not show who holds the KVM.

The BMC sends frames only when the picture changes: on a still screen the counter in the JViewer header shows 0 frames/s although the picture is there. So "no frames" applies only until the first frame arrives; after it, a still screen is normal and the client is not restarted.

## How the panel closes the client

JViewer does not close the session on the BMC if it is simply killed with a signal: video redirection on the BMC stays on, and the next client may get no frames. So the panel first sends the client window `WM_DELETE_WINDOW`, like the window's "close" button (`kvm/xclose.go`, its own small X11 client without dependencies). In response JViewer stops video on the BMC (`OnVideoStopRedirection`) and exits. If the process has not exited in 6 seconds, the panel sends SIGTERM, then SIGKILL.
