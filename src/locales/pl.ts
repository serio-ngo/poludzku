import type { Rec } from "../lib/decide.ts"

export type View = {
  preset: "lifecycle" | "generic" | "custom" | "unknown"
  outcome: "open" | "done" | "closed"
  stage: { index: number; total: number } | null
  health: "passing" | "pending" | "failed" | "parked" | "no-checks" | "unknown"
  mover: { kind: "viewer" | "person" | "someone" | "agent" | "automation" | "nobody" | "unknown"; login?: string }
  next: { index: number } | null
  stageNameKey?: unknown
}

export default {
  skip: "Przejdź do treści",
  glyph: {
    hourglass: { word: "czeka" },
    "circle-dashed": { word: "w pracy" },
    "circle-check": { word: "sprawdzenia przeszły" },
    "circle-alert": { word: "stoi: sprawdzenie wykryło błąd" },
    "circle-pause": { word: "wstrzymane" },
    circle: { word: "bez sprawdzeń" },
    "circle-help": { word: "nie wiemy" },
    viewer: { word: "Ty" },
    person: { word: "osoba" },
    "user-round": { word: "ktoś" },
    bot: { word: "agent" },
    cog: { word: "automat" },
    "circle-off": { word: "nikt" },
    "arrow-right": { word: "co dalej" },
    "external-link": { word: "Otwórz na GitHubie" },
    "refresh-cw": { word: "Odśwież" },
    "chevron-right": { word: "Szczegóły" },
    "log-in": { word: "Zaloguj" },
    "log-out": { word: "Wyloguj" },
    scale: { word: "Regulamin" },
    lock: { word: "Nie masz dostępu" },
    "cloud-off": { word: "GitHub nie odpowiada" },
    "git-branch": { word: "Nie ma takiego zadania" },
    "search-x": { word: "Nie ma takiej strony" },
    inbox: { word: "Nic nie czeka" },
    ellipsis: { word: "Nie wszystko się wczytało" },
  },
  legend: [
    "hourglass", "circle-dashed", "circle-check", "circle-alert", "circle-pause", "circle", "circle-help",
    "viewer", "person", "user-round", "bot", "cog", "circle-off", "arrow-right", "external-link",
    "refresh-cw", "chevron-right", "log-in", "log-out", "scale",
  ] as const,
  stages: {
    lifecycle: {
      1: "Opis zadania", 2: "Sprawdzanie opisu", 3: "Zatwierdzenie opisu", 4: "Testy",
      5: "Zatwierdzenie testów", 6: "Pisanie kodu", 7: "Odbiór zmian",
    } as Record<number, string>,
    generic: { 1: "Zadanie", 2: "W pracy", 3: "Sprawdzanie", 4: "Przegląd", 5: "Poprawki" } as Record<number, string>,
  },
  mover: { viewer: "Ty", someone: "ktoś", agent: "agent", automation: "automat", nobody: "nikt", unknown: "nie wiemy" },
  outcome: { done: "gotowe", closed: "zamknięte" },
  stripLabel: (index: number, total: number, name: string) => `${index} z ${total} · ${name}`,
  action: {
    review: (r: Rec) => `Przejrzyj #${r.number}`,
    fix_checks: (r: Rec) => `Napraw ${r.check}`,
    reply: (r: Rec) => `Odpowiedz osobie ${r.login}`,
    merge: (r: Rec) => `Połącz #${r.number} z kodem`,
    unknown: () => "Nie wiemy, co dalej",
  },
  unavailable: {
    noAccess: "Nie masz dostępu",
    unavailable: "GitHub nie odpowiada",
    expired: "Zaloguj się ponownie",
    noTask: "Nie ma takiego zadania",
    notFound: "Nie ma takiej strony",
    empty: "Nic nie czeka",
    partial: "Nie wszystko się wczytało",
  },
  details: {
    summary: "Szczegóły",
    checks: "Sprawdzenia automatyczne",
    reviews: "Przeglądy kodu",
    labels: "Etykiety",
    linked: "Powiązane zadania i zmiany",
    commits: "Zapisane zmiany (commity)",
    deployments: "Wdrożenia",
  },
  tagline: { before: "Czyj ", marked: "ruch", after: "?" },
  entry: { label: "Repozytorium (właściciel/nazwa) lub adres z GitHuba", placeholder: "owner/repo", button: "Otwórz" },
  board: { mine: "Twój ruch", all: "Wszystkie" },
  footer: { nav: "Stopka", terms: "Regulamin", source: "Kod źródłowy" },
  nav: { lang: "EN", home: "Strona główna" },
  readAt: (time: string) => `Stan z ${time}`,
}
