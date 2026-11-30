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
    "circle-alert": { word: "stoi, sprawdzenie nie przeszło" },
    "circle-pause": { word: "stoi, wstrzymane" },
    circle: { word: "brak sprawdzeń" },
    "circle-help": { word: "brak danych" },
    viewer: { word: "Ty" },
    person: { word: "login" },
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
    lock: { word: "Brak dostępu" },
    "cloud-off": { word: "GitHub nie odpowiada" },
    "git-branch": { word: "Brak zadania" },
    "search-x": { word: "Nie ma strony" },
    inbox: { word: "Nic nie czeka" },
    ellipsis: { word: "Lista niepełna" },
  },
  legend: [
    "hourglass", "circle-dashed", "circle-check", "circle-alert", "circle-pause", "circle", "circle-help",
    "viewer", "person", "user-round", "bot", "cog", "circle-off", "arrow-right", "external-link",
    "refresh-cw", "chevron-right", "log-in", "log-out", "scale",
  ] as const,
  stages: {
    lifecycle: {
      1: "Opis zadania", 2: "Przegląd opisu", 3: "Zatwierdzenie opisu", 4: "Testy",
      5: "Zatwierdzenie testów", 6: "Kod", 7: "Odbiór",
    } as Record<number, string>,
    generic: { 1: "Zadanie", 2: "W pracy", 3: "Sprawdzanie", 4: "Przegląd", 5: "Poprawki" } as Record<number, string>,
  },
  mover: { viewer: "Ty", someone: "ktoś", agent: "agent", automation: "automat", nobody: "nikt", unknown: "brak danych" },
  outcome: { done: "gotowe", closed: "zamknięte" },
  stripLabel: (index: number, total: number, name: string) => `${index} z ${total} · ${name}`,
  action: {
    unblock: () => "Odblokuj: przeczytaj status",
    answer_spec: () => "Odpowiedz na pytania do opisu",
    approve_spec: () => "Zatwierdź opis",
    approve_tests: (r: Rec) => `Zatwierdź testy #${r.number}`,
    address_review: (r: Rec) => `Popraw po przeglądzie #${r.number}`,
    review: (r: Rec) => `Przejrzyj #${r.number}`,
    fix_checks: (r: Rec) => `Napraw ${r.check}`,
    reply: (r: Rec) => `Odpowiedz ${r.login}`,
    merge: (r: Rec) => `Scal #${r.number}`,
    unknown: () => "Nie wiadomo",
  },
  actionNeutral: {
    unblock: () => "Zablokowane: zobacz status",
    answer_spec: () => "Pytania do opisu czekają na odpowiedź",
    approve_spec: () => "Opis do zatwierdzenia",
    approve_tests: (r: Rec) => `Testy do zatwierdzenia #${r.number}`,
    address_review: (r: Rec) => `Do poprawy po przeglądzie #${r.number}`,
    review: (r: Rec) => `Do przejrzenia #${r.number}`,
    fix_checks: (r: Rec) => `Do naprawy: ${r.check}`,
    reply: (r: Rec) => `Do odpowiedzi: ${r.login}`,
    merge: (r: Rec) => `Do scalenia #${r.number}`,
    unknown: () => "Nie wiadomo",
  },
  step: { heading: "Następny krok", none: "Nic nie czeka na ludzi", unknown: "Nie wiadomo, co dalej" },
  unavailable: {
    noAccess: "Brak dostępu",
    unavailable: "GitHub nie odpowiada",
    expired: "Sesja wygasła",
    noTask: "Brak zadania",
    notFound: "Nie ma strony",
    empty: "Nic nie czeka",
    partial: "Lista niepełna",
  },
  details: {
    summary: "Szczegóły",
    checks: "Sprawdzenia (CI)",
    reviews: "Przeglądy (review)",
    labels: "Etykiety",
    linked: "Powiązane zadania i PR",
    commits: "Commity",
    deployments: "Wdrożenia",
  },
  tagline: { before: "Czyj ", marked: "ruch", after: "?" },
  entry: { label: "owner/repo lub adres z GitHuba", placeholder: "owner/repo", button: "Otwórz" },
  board: { mine: "Twój ruch", all: "Wszystkie" },
  footer: { nav: "Stopka", terms: "Regulamin", source: "Kod źródłowy" },
  nav: { lang: "EN", home: "Strona główna" },
  readAt: (time: string) => `Odczytano o ${time}`,
}
