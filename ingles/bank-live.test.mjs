import assert from "node:assert/strict";
import test from "node:test";
import { BLOQUES } from "./curso-model.mjs";
import {
  EXERCISE_BANK_SELECT,
  answersFieldHtml,
  audioEpisodioHtml,
  enunciadoHtml,
  isDirectAudioUrl,
  exerciseBankPath,
  hydrateExerciseLists,
  itemFromRow,
  passageShows,
  questionBlockHtml,
  splitExercisePrompt,
  textoLecturaHtml,
} from "./bank-live.mjs";

const PASSAGE = "Reading · Part 5\n\nThe index fund won.\n\nFees ate the gains.";
const OTHER = "Reading · Part 6\n\nText A likes focus.\n\nText B does not.";

function row(partial) {
  return {
    id: partial.code + "-id",
    skill: "reading",
    part: 5,
    type: "choice",
    prompt: PASSAGE + "\n\n❓ What is the main point?",
    options: ["Benefit and cost.", "Only losses."],
    grammar: "Main point",
    level: "C1",
    audio_url: null,
    accent: null,
    duration_label: null,
    sort: 14,
    ...partial,
  };
}

function offlineState() {
  return {
    prompts: {
      grammar: [
        { code: "p1-a", skill: "grammar", part: 1, type: "choice", q: "Old grammar", answers: ["had arrived"], grammar: "Third conditional" },
        { code: "p1-b", skill: "grammar", part: 1, type: "choice", q: "Reported", answers: ["had spent"] },
        { code: "p4-a", skill: "grammar", part: 4, type: "text", q: "Wish", keyword: "WISH" },
      ],
      reading: [
        { code: "p5-a", skill: "reading", part: 5, type: "choice", q: "Old reading", answers: ["stale"] },
        { code: "p5-b", skill: "reading", part: 5, type: "choice", q: "Old detail", answers: ["stale"] },
        { code: "p6-a", skill: "reading", part: 6, type: "choice", q: "Old cross", answers: ["stale"] },
      ],
      listening: [
        { code: "lis-1", skill: "listening", part: 1, type: "choice", q: "Old listen", answers: ["stale"], audioUrl: "https://example.invalid/old", duration: "15–20 min" },
        { code: "lis-2", skill: "listening", part: 2, type: "choice", q: "Old 2", answers: ["stale"] },
      ],
      vocab: [
        { code: "voc-1", skill: "vocab", part: null, type: "choice", q: "Keep vocab", answers: ["compelling"] },
      ],
    },
    placement: [
      { code: "plc-1", skill: "placement", part: 1, type: "choice", q: "Old placement", answers: ["would have avoided"] },
      { code: "plc-6", skill: "placement", part: 4, type: "text", q: "Wish", keyword: "WISH" },
    ],
    mocks: {
      mini: ["p1-a", "p4-a", "p5-a", "lis-1"],
      reading: ["p5-a", "p5-b", "p6-a"],
      grammar: ["p1-a", "p1-b", "p4-a"],
      listening: ["lis-1", "lis-2"],
      full: ["p1-a", "p5-a", "p6-a", "lis-1", "lis-2"],
    },
    blocks: [
      {
        id: "b1",
        actividades: [
          { id: "b1-r56", kind: "exercises", codes: ["p5-a", "p5-b", "p6-a"] },
          { id: "b1-listen", kind: "exercises", codes: ["lis-1", "lis-2"] },
          { id: "b1-uoe", kind: "exercises", codes: ["p1-a", "p4-a"] },
        ],
      },
    ],
  };
}

test("the bank query asks for the live columns in sort, code order", () => {
  const path = exerciseBankPath();
  const select = path.split("select=")[1].split("&")[0];
  assert.equal(select, EXERCISE_BANK_SELECT);
  assert.match(path, /order=sort\.asc,code\.asc/);
  assert.equal(path.includes("license_status"), false);
});

test("a prompt splits on the question marker and keeps paragraph breaks", () => {
  const split = splitExercisePrompt(PASSAGE + "\n\n❓ What is the main point?");
  assert.equal(split.texto, PASSAGE);
  assert.equal(split.q, "What is the main point?");
  assert.deepEqual(splitExercisePrompt("Just a question"), { texto: "", q: "Just a question" });
  const item = itemFromRow(row({ code: "p5-a", options: '["Benefit and cost.","Only losses."]' }));
  assert.equal(item.texto, PASSAGE);
  assert.deepEqual(item.answers, ["Benefit and cost.", "Only losses."]);
  assert.equal(itemFromRow(row({ code: "lis-2b", type: "text", options: null, prompt: "Listen.\n\n❓ Finish the ___." })).answers, undefined);
});

test("live rows replace a skill, keep a skill with no rows, and do not mutate the fallback", () => {
  const state = offlineState();
  const vocab = state.prompts.vocab;
  const stale = state.prompts.reading[0];
  hydrateExerciseLists(state, [
    row({ code: "p5-a", sort: 14, prompt: PASSAGE + "\n\n❓ Live question A?" }),
    row({ code: "p5-b", sort: 15, prompt: PASSAGE + "\n\n❓ Live question B?" }),
    row({ code: "p5-c", sort: 40, prompt: PASSAGE + "\n\n❓ Live question C?" }),
    row({ code: "p6-a", part: 6, sort: 16, prompt: OTHER + "\n\n❓ Cross-text?" }),
    row({
      code: "lis-1",
      skill: "listening",
      part: 1,
      sort: 22,
      prompt: "Escucha el episodio.\n\n❓ Why are prices rising?",
      options: ["Supply.", "Wages."],
      audio_url: "https://www.bbc.co.uk/learningenglish/ep-220929",
      accent: "Británico",
      duration_label: "≈6 min",
    }),
    row({
      code: "lis-1b",
      skill: "listening",
      part: 1,
      sort: 43,
      type: "text",
      options: null,
      prompt: "Escucha el episodio.\n\n❓ The year was ___.",
      audio_url: "https://www.bbc.co.uk/learningenglish/ep-220929",
      accent: "Británico",
      duration_label: "≈6 min",
    }),
    row({ code: "p1-a", skill: "grammar", part: 1, sort: 6, type: "choice", prompt: "Updated grammar", options: ["had arrived", "arrives"] }),
    row({ code: "p4-a", skill: "grammar", part: 4, sort: 12, type: "text", prompt: "Keyword: WISH.", options: null }),
    row({ code: "plc-1", skill: "placement", part: 1, sort: 0, prompt: "Live placement", options: ["would have avoided"] }),
    row({ code: "plc-6", skill: "placement", part: 4, sort: 5, type: "text", prompt: "Live wish", options: null }),
  ]);
  assert.equal(state.prompts.vocab, vocab);
  assert.equal(stale.q, "Old reading");
  assert.deepEqual(state.prompts.reading.map((item) => item.code), ["p5-a", "p5-b", "p5-c", "p6-a"]);
  assert.equal(state.prompts.reading[0].q, "Live question A?");
  assert.equal(state.prompts.reading[0].texto, PASSAGE);
  assert.equal(state.prompts.reading[2].texto, PASSAGE);
  assert.equal(state.prompts.grammar.find((item) => item.code === "p4-a").keyword, "WISH");
  assert.equal(state.prompts.grammar.find((item) => item.code === "p1-b"), undefined);
  assert.equal(state.prompts.listening.find((item) => item.code === "lis-1").audioUrl, "https://www.bbc.co.uk/learningenglish/ep-220929");
  assert.equal(state.prompts.listening.find((item) => item.code === "lis-1").duration, "≈6 min");
  assert.equal(state.prompts.listening.find((item) => item.code === "lis-1b").type, "text");
  assert.equal(state.prompts.listening.find((item) => item.code === "lis-1b").answers, undefined);
  assert.deepEqual(state.placement.map((item) => item.code), ["plc-1", "plc-6"]);
  assert.equal(state.placement[1].keyword, "WISH");
  assert.deepEqual(state.mocks.reading, ["p5-a", "p5-b", "p5-c", "p6-a"]);
  assert.deepEqual(state.mocks.listening, ["lis-1", "lis-1b"]);
  assert.deepEqual(state.mocks.mini, ["p1-a", "p4-a", "p5-a", "p5-c", "lis-1", "lis-1b"]);
  assert.equal(state.mocks.mini.includes("p1-b"), false);
  assert.deepEqual(state.mocks.full, ["p1-a", "p5-a", "p5-c", "p6-a", "lis-1", "lis-1b"]);
  assert.deepEqual(state.blocks[0].actividades[0].codes, ["p5-a", "p5-b", "p5-c", "p6-a"]);
  assert.deepEqual(state.blocks[0].actividades[1].codes, ["lis-1", "lis-1b"]);
  assert.deepEqual(state.blocks[0].actividades[2].codes, ["p1-a", "p4-a"]);
});

test("an empty bank leaves every offline list in place", () => {
  const state = offlineState();
  const reading = state.prompts.reading;
  const mini = state.mocks.mini.slice();
  hydrateExerciseLists(state, []);
  assert.equal(state.prompts.reading, reading);
  assert.deepEqual(state.mocks.mini, mini);
  assert.equal(state.prompts.reading[0].q, "Old reading");
});

test("the same passage is shown once and the next passage is shown again", () => {
  const items = [
    { code: "p5-a", texto: PASSAGE, q: "A?", type: "choice", answers: ["One <two>", "Three"] },
    { code: "p5-b", texto: PASSAGE, q: "B?", type: "choice", answers: ["Yes"] },
    { code: "p5-c", texto: PASSAGE, q: "C?", type: "text" },
    { code: "p6-a", texto: OTHER, q: "D?", type: "choice", answers: ["Both"] },
  ];
  assert.deepEqual(passageShows(items), [true, false, false, true]);
  const html = items.map((item, index) => questionBlockHtml(item, passageShows(items)[index], { name: "q-" + item.code })).join("");
  assert.equal(html.split('class="texto-lectura"').length - 1, 2);
  assert.match(html, /texto-lectura/);
  assert.match(html, /One &lt;two&gt;/);
  assert.match(html, /<b class="enunciado">A\?<\/b>/);
  assert.match(html, /<b class="enunciado">B\?<\/b>/);
  assert.equal(html.includes("B?</b>" + textoLecturaHtml(PASSAGE).replace("A?", "")), false);
  assert.match(html, /data-texto="p5-c"/);
  assert.equal(answersFieldHtml(items[2], { textAttribute: "data-texto" }).includes("radio"), false);
  assert.match(enunciadoHtml("Line\n\nNext"), /<b class="enunciado">Line\n\nNext<\/b>/);
});

test("listening renders a direct episode link with duration and accent", () => {
  const item = {
    code: "lis-1",
    type: "choice",
    q: "Why are prices rising?",
    texto: "Escucha el episodio.\n\nPulsa play.",
    answers: ['Supply & "war".'],
    audioUrl: "https://www.bbc.co.uk/learningenglish/ep-220929",
    accent: "Británico",
    duration: "≈6 min",
  };
  const html = questionBlockHtml(item, true, { name: "mock-lis-1", audioAttrs: 'data-mock-audio="lis-1"' });
  assert.match(html, /class="texto-lectura"/);
  assert.match(html, /white-space|texto-lectura/);
  assert.match(html, /href="https:\/\/www\.bbc\.co\.uk\/learningenglish\/ep-220929"/);
  assert.match(html, /target="_blank"/);
  assert.match(html, /rel="noopener noreferrer"/);
  assert.match(html, /data-mock-audio="lis-1"/);
  assert.match(html, /Abrir audio en otra pestaña/);
  assert.match(html, /≈6 min · Británico/);
  assert.match(html, /Supply &amp; &quot;war&quot;/);
  assert.equal(html.includes("<audio"), false);
  assert.equal(audioEpisodioHtml({ audioUrl: "" }), "");
});

test("audioEpisodioHtml opens in a new tab, keeps attrs, and adds a player for audio files", () => {
  const page = audioEpisodioHtml({ audioUrl: "https://www.bbc.co.uk/learningenglish/ep-220929" }, 'id="open-audio"');
  assert.match(page, /target="_blank"/);
  assert.match(page, /rel="noopener noreferrer"/);
  assert.match(page, /id="open-audio"/);
  assert.match(page, /Abrir audio en otra pestaña/);
  assert.equal(page.includes("preventDefault"), false);
  assert.equal(page.includes("<audio"), false);

  const file = audioEpisodioHtml({ audioUrl: "https://cdn.example.test/clip.mp3?token=1" }, 'data-audio="lis-1"');
  assert.match(file, /target="_blank"/);
  assert.match(file, /rel="noopener noreferrer"/);
  assert.match(file, /data-audio="lis-1"/);
  assert.match(file, /<audio class="audio-inline" controls preload="none" src="https:\/\/cdn\.example\.test\/clip\.mp3\?token=1"><\/audio>/);

  for (const ext of ["m4a", "ogg", "wav", "aac", "MP3"]) {
    const html = audioEpisodioHtml({ audioUrl: "https://cdn.example.test/clip." + ext });
    assert.match(html, /<audio[^>]*\scontrols[\s>]/);
    assert.match(html, /preload="none"/);
  }
  assert.equal(isDirectAudioUrl("https://cdn.example.test/clip.mp3?download=1"), true);
  assert.equal(isDirectAudioUrl("https://www.bbc.co.uk/learningenglish/ep-220929"), false);
});

test("course blocks on the real camino pick up a new part-5 question without dropping part 6", () => {
  const blocks = structuredClone(BLOQUES);
  const state = offlineState();
  state.blocks = blocks;
  state.prompts.reading = [
    { code: "p5-a", skill: "reading", part: 5, type: "choice", q: "a", answers: ["a"] },
    { code: "p5-b", skill: "reading", part: 5, type: "choice", q: "b", answers: ["b"] },
    { code: "p6-a", skill: "reading", part: 6, type: "choice", q: "c", answers: ["c"] },
    { code: "p6-b", skill: "reading", part: 6, type: "choice", q: "d", answers: ["d"] },
    { code: "p7-a", skill: "reading", part: 7, type: "choice", q: "e", answers: ["e"] },
    { code: "p7-b", skill: "reading", part: 7, type: "choice", q: "f", answers: ["f"] },
    { code: "p8-a", skill: "reading", part: 8, type: "choice", q: "g", answers: ["g"] },
    { code: "p8-b", skill: "reading", part: 8, type: "choice", q: "h", answers: ["h"] },
  ];
  state.prompts.listening = [
    { code: "lis-1", skill: "listening", part: 1, type: "choice", q: "1", answers: ["a"] },
    { code: "lis-2", skill: "listening", part: 2, type: "choice", q: "2", answers: ["a"] },
    { code: "lis-3", skill: "listening", part: 3, type: "choice", q: "3", answers: ["a"] },
    { code: "lis-4", skill: "listening", part: 4, type: "choice", q: "4", answers: ["a"] },
  ];
  hydrateExerciseLists(state, [
    row({ code: "p5-a", sort: 14 }),
    row({ code: "p5-b", sort: 15 }),
    row({ code: "p5-c", sort: 40 }),
    row({ code: "p6-a", part: 6, sort: 16, prompt: OTHER + "\n\n❓ A?" }),
    row({ code: "p6-b", part: 6, sort: 17, prompt: OTHER + "\n\n❓ B?" }),
    row({ code: "p7-c", part: 7, sort: 41, prompt: "Train.\n\n❓ C?" }),
    row({ code: "p8-c", part: 8, sort: 42, prompt: "Voices.\n\n❓ D?" }),
    row({ code: "lis-1", skill: "listening", part: 1, sort: 22, prompt: "Ep 1\n\n❓ Q", audio_url: "https://example.test/1", duration_label: "≈6 min", accent: "Británico" }),
    row({ code: "lis-1b", skill: "listening", part: 1, sort: 43, prompt: "Ep 1\n\n❓ Qb", audio_url: "https://example.test/1" }),
    row({ code: "lis-3b", skill: "listening", part: 3, sort: 45, prompt: "Ep 3\n\n❓ Q", audio_url: "https://example.test/3" }),
  ]);
  const reading56 = blocks[1].actividades.find((item) => item.id === "b1-r56");
  const reading78 = blocks[1].actividades.find((item) => item.id === "b1-r78");
  const listening = blocks[0].actividades.find((item) => item.id === "b0-listening");
  const vocab = blocks[1].actividades.find((item) => item.id === "b1-voc");
  assert.deepEqual(reading56.codes, ["p5-a", "p5-b", "p5-c", "p6-a", "p6-b"]);
  assert.equal(reading78.codes.includes("p7-c"), true);
  assert.equal(reading78.codes.includes("p8-c"), true);
  assert.equal(reading78.codes.includes("p5-c"), false);
  assert.deepEqual(listening.codes.slice(0, 2), ["lis-1", "lis-1b"]);
  assert.equal(vocab.codes.includes("lis-3b"), true);
  assert.equal(vocab.codes.includes("lis-1b"), false);
  assert.deepEqual(BLOQUES[1].actividades.find((item) => item.id === "b1-r56").codes, ["p5-a", "p5-b", "p6-a", "p6-b"]);
});
