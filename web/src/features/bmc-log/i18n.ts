import { makeT } from "@/shared/i18n";

export const t = makeT({
  "BMC держит журнал в памяти и стирает его при каждом перезапуске. Панель забирает его раз в 15 минут и перед перезапуском BMC и хранит у себя.": "The BMC keeps its log in memory and erases it on every restart. The panel fetches it every 15 minutes and before each BMC restart, and stores it.",
  "Адрес": "Address",
  "Время": "Time",
  "Все": "All",
  "Входы в BMC": "BMC logins",
  "Журналы": "Logs",
  "Забрать у BMC": "Fetch from BMC",
  "Записей пока нет": "No entries yet",
  "Как": "Via",
  "Какие записи": "Which entries",
  "Кто входил в BMC": "Who logged in to the BMC",
  "Неудачные ({n})": "Failed ({n})",
  "Неудачные": "Failed",
  "Неудачных входов нет": "No failed logins",
  "Последний раз забран {time}.": "Last fetched {time}.",
  "Сейчас журнал у BMC не забран: {error}. Ниже — то, что панель сохранила раньше.": "Could not fetch the log from the BMC right now: {error}. Below is what the panel saved earlier.",
  "Учётка": "Account",
  "Чаще всего входили с адресов:": "Most frequent login addresses:",
  "Что": "Event",
});
