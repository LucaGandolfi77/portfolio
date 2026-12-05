/* Knowledge cards. Trusted static HTML, bilingual. Facts reviewed; see CHANGELOG 0.2.0. */
(() => {
const { T } = window.I18n;
const term = s => `<span class="c-term">${s}</span>`;
const paper = (label, url) => `<a class="c-paper" href="${url}" target="_blank" rel="noopener">📄 ${label}</a>`;
const P = {
  bpe: paper('Sennrich et al. 2016 — Neural Machine Translation of Rare Words with Subword Units', 'https://arxiv.org/abs/1508.07909'),
  gpt3: paper('Brown et al. 2020 — Language Models are Few-Shot Learners (GPT-3)', 'https://arxiv.org/abs/2005.14165'),
  attn: paper('Vaswani et al. 2017 — Attention Is All You Need', 'https://arxiv.org/abs/1706.03762'),
  bahdanau: paper('Bahdanau et al. 2014 — Neural Machine Translation by Jointly Learning to Align and Translate', 'https://arxiv.org/abs/1409.0473'),
  fan: paper('Fan et al. 2018 — Hierarchical Neural Story Generation (top-k)', 'https://arxiv.org/abs/1805.04833'),
  nucleus: paper('Holtzman et al. 2020 — The Curious Case of Neural Text Degeneration (top-p)', 'https://arxiv.org/abs/1904.09751'),
  minp: paper('Nguyen et al. 2024 — Min-p sampling', 'https://arxiv.org/abs/2407.01082'),
  minpc: paper('Schaeffer et al. 2025 — A critical analysis of min-p', 'https://arxiv.org/abs/2506.13681'),
  lost: paper('Liu et al. 2023 — Lost in the Middle', 'https://arxiv.org/abs/2307.03172'),
  cot: paper('Wei et al. 2022 — Chain-of-Thought Prompting', 'https://arxiv.org/abs/2201.11903'),
  zcot: paper('Kojima et al. 2022 — Large Language Models are Zero-Shot Reasoners', 'https://arxiv.org/abs/2205.11916'),
  sc: paper('Wang et al. 2022 — Self-Consistency', 'https://arxiv.org/abs/2203.11171'),
  tot: paper('Yao et al. 2023 — Tree of Thoughts', 'https://arxiv.org/abs/2305.10601'),
  persona: paper('Zheng et al. 2024 — When “A Helpful Assistant” Is Not Really Helpful', 'https://arxiv.org/abs/2311.10054'),
  why: paper('Kalai et al. 2025 — Why Language Models Hallucinate', 'https://arxiv.org/abs/2509.04664'),
  rag: paper('Lewis et al. 2020 — Retrieval-Augmented Generation', 'https://arxiv.org/abs/2005.11401'),
  rlhf: paper('Christiano et al. 2017 — Deep RL from Human Preferences', 'https://arxiv.org/abs/1706.03741'),
  instruct: paper('Ouyang et al. 2022 — InstructGPT', 'https://arxiv.org/abs/2203.02155'),
  dpo: paper('Rafailov et al. 2023 — Direct Preference Optimization', 'https://arxiv.org/abs/2305.18290'),
  lora: paper('Hu et al. 2021 — LoRA', 'https://arxiv.org/abs/2106.09685'),
  moe: paper('Shazeer et al. 2017 — Sparsely-Gated Mixture-of-Experts', 'https://arxiv.org/abs/1701.06538'),
  mixtral: paper('Jiang et al. 2024 — Mixtral of Experts', 'https://arxiv.org/abs/2401.04088'),
  searle: paper('Searle 1980 — Minds, Brains, and Programs (Chinese Room)', 'https://doi.org/10.1017/S0140525X00005756')
};

window.Concepts = {
tokeni: { title: T('🧬 Tokenizzazione e dati di addestramento', '🧬 Tokenization and training data'), body: T(
`<p><b>Cosa sono i token?</b> Un LLM scompone il testo in ${term('token')}: parole intere, pezzi di parole, spazi, punteggiatura. Ogni token è un numero.</p>
<p><b>Byte-Pair Encoding (BPE)</b>, usato per esempio da GPT e Llama (con varianti):</p>
<ol><li>si parte da caratteri o byte</li><li>si contano le coppie adiacenti nel corpus</li><li>si fonde la coppia più frequente in un nuovo simbolo</li><li>si ripete fino alla dimensione di vocabolario voluta</li></ol>
<p>I vocabolari vanno da circa 32.000 token (Llama 2) a oltre 100.000 o 200.000 nei modelli successivi. In inglese 1 token ≈ 0,75 parole, come regola approssimativa. Altre lingue, italiano compreso, richiedono spesso più token per dire la stessa cosa, perché il vocabolario è appreso da dati in prevalenza inglesi; il rapporto dipende dal tokenizzatore.</p>
<p><b>Addestramento.</b> Il compito di base è la ${term('next-token prediction')}: dato un testo, prevedere il token successivo. GPT-3 fu addestrato su circa 300 miliardi di token. Molti modelli recenti non dichiarano tutti i loro dati. Dopo il pre-addestramento seguono di solito fasi di istruzione e preferenze.</p>
<p><b>Limiti.</b> Il modello vede token, non lettere: per questo contare le lettere di una parola può metterlo in difficoltà.</p>${P.bpe}${P.gpt3}`,
`<p><b>What are tokens?</b> An LLM splits text into ${term('tokens')}: whole words, word pieces, spaces, punctuation. Each token is a number.</p>
<p><b>Byte-Pair Encoding (BPE)</b>, used for example by GPT and Llama (with variants):</p>
<ol><li>start from characters or bytes</li><li>count adjacent pairs in the corpus</li><li>merge the most frequent pair into a new symbol</li><li>repeat until the vocabulary reaches the target size</li></ol>
<p>Vocabularies range from about 32,000 tokens (Llama 2) to more than 100,000 or 200,000 in later models. In English 1 token ≈ 0.75 words, as a rough rule. Other languages, Italian included, often need more tokens to say the same thing because the vocabulary is learned from mostly English data; the ratio depends on the tokenizer.</p>
<p><b>Training.</b> The basic task is ${term('next-token prediction')}: given some text, predict the next token. GPT-3 was trained on about 300 billion tokens. Many recent models do not fully disclose their data. Pre-training is usually followed by instruction and preference tuning.</p>
<p><b>Limits.</b> The model sees tokens, not letters: that is why counting the letters in a word can trip it up.</p>${P.bpe}${P.gpt3}`) },

probabilita: { title: T('🌊 Inferenza e softmax', '🌊 Inference and softmax'), body: T(
`<p>L’<b>inferenza</b> è ${term('autoregressiva')}: ogni token generato entra nell’input del successivo.</p>
<p><b>Softmax</b> trasforma i punteggi grezzi (logit z) in probabilità che sommano a 1:</p>
<p class="formula">P(i) = exp(z<sub>i</sub> / T) / Σ<sub>j</sub> exp(z<sub>j</sub> / T)</p>
<p>T è la temperatura (T = 1 lascia la distribuzione invariata).</p>
<p><b>Greedy decoding:</b> prende sempre il token più probabile. Prevedibile, a volte ripetitivo.</p>
<p><b>Beam search:</b> tiene in parallelo le K sequenze parziali migliori; molto usata in traduzione e riconoscimento vocale. Non garantisce la sequenza ottima.</p>
<p><b>Sampling:</b> si estrae un token secondo le probabilità, spesso dopo un taglio top-k o top-p.</p>${P.nucleus}${P.fan}`,
`<p><b>Inference</b> is ${term('autoregressive')}: each generated token becomes part of the input for the next.</p>
<p><b>Softmax</b> turns raw scores (logits z) into probabilities that add up to 1:</p>
<p class="formula">P(i) = exp(z<sub>i</sub> / T) / Σ<sub>j</sub> exp(z<sub>j</sub> / T)</p>
<p>T is the temperature (T = 1 leaves the distribution unchanged).</p>
<p><b>Greedy decoding:</b> always take the most likely token. Predictable, sometimes repetitive.</p>
<p><b>Beam search:</b> keep the K best partial sequences in parallel; widely used in translation and speech recognition. It does not guarantee the optimal sequence.</p>
<p><b>Sampling:</b> draw a token according to the probabilities, often after a top-k or top-p cut.</p>${P.nucleus}${P.fan}`) },

attenzione: { title: T('✨ Self-attention e Transformer', '✨ Self-attention and the Transformer'), body: T(
`<p>Il Transformer (2017) sostituisce l’elaborazione passo-passo delle RNN/LSTM con la ${term('self-attention')}. L’attenzione esisteva già (2014); la novità fu costruirci sopra tutta l’architettura. In addestramento e nella lettura del prompt le posizioni si calcolano in parallelo; la generazione resta un token alla volta.</p>
<p>Da ogni token, tramite matrici apprese, si ricavano tre vettori: <b>Query</b> (cosa cerco), <b>Key</b> (cosa sono), <b>Value</b> (cosa porto).</p>
<p class="formula">Attention(Q, K, V) = softmax(Q Kᵀ / √d<sub>k</sub>) V</p>
<p>Nei modelli che generano testo l’attenzione è <b>causale</b>: ogni token vede solo sé stesso e i precedenti.</p>
<p><b>Multi-head:</b> più attenzioni in parallelo, poi concatenate e proiettate. Le teste possono specializzarsi, ma nessuno assegna loro un compito.</p>
<p><b>Blocco:</b> attention e rete feed-forward (ReLU, GELU o varianti), con connessioni residue e normalizzazione (oggi di solito prima di ogni sottostrato). Un modello grande impila decine o oltre un centinaio di blocchi.</p>
<p><b>Posizione:</b> la sola attention non conosce l’ordine; si aggiunge informazione posizionale (sinusoidi, embedding appresi, oggi spesso RoPE).</p>${P.bahdanau}${P.attn}`,
`<p>The Transformer (2017) replaces the step-by-step processing of RNNs/LSTMs with ${term('self-attention')}. Attention already existed (2014); the novelty was building the whole architecture on it. In training and when reading the prompt, positions are computed in parallel; generation is still one token at a time.</p>
<p>From each token, learned matrices produce three vectors: <b>Query</b> (what I seek), <b>Key</b> (what I am), <b>Value</b> (what I bring).</p>
<p class="formula">Attention(Q, K, V) = softmax(Q Kᵀ / √d<sub>k</sub>) V</p>
<p>In text-generating models attention is <b>causal</b>: each token only sees itself and earlier ones.</p>
<p><b>Multi-head:</b> several attentions in parallel, then concatenated and projected. Heads may specialise, but nobody assigns them a job.</p>
<p><b>Block:</b> attention and a feed-forward network (ReLU, GELU or variants), with residual connections and normalisation (today usually before each sub-layer). A large model stacks dozens to over a hundred blocks.</p>
<p><b>Position:</b> attention alone ignores order, so positional information is added (sinusoids, learned embeddings, today often RoPE).</p>${P.bahdanau}${P.attn}`) },

temperatura: { title: T('🌡️ Temperatura, top-k, top-p', '🌡️ Temperature, top-k, top-p'), body: T(
`<p class="formula">P(i) = exp(z<sub>i</sub> / T) / Σ<sub>j</sub> exp(z<sub>j</sub> / T)</p>
<ul><li><b>T → 0:</b> greedy (la formula non si calcola a T = 0: è il limite)</li><li><b>T = 1:</b> distribuzione originale</li><li><b>T &gt; 1:</b> più piatta e casuale</li><li><b>T → ∞:</b> tende all’uniforme</li></ul>
<p><b>Top-k:</b> restano i k token più probabili, rinormalizzati. k = 1 equivale al greedy; valori come 40–50 sono comuni.</p>
<p><b>Top-p (nucleus):</b> si ordinano i token e si tiene il gruppo più piccolo la cui somma raggiunge p. Se i primi tre arrivano al 92% e p = 0,9, si campiona fra quei tre (o meno, se già due bastano).</p>
<p><b>Min-p:</b> scarta i token con probabilità inferiore a p<sub>base</sub> × probabilità massima. I vantaggi dichiarati dagli autori sono stati contestati da un’analisi successiva.</p>
<p><b>Punti di partenza, non regole:</b> temperature basse per compiti precisi, più alte per scrittura creativa. I default cambiano fra servizi, e alcuni modelli reasoning non permettono di regolarle. T = 0 non garantisce risposte identiche su tutti i servizi.</p>${P.fan}${P.nucleus}${P.minp}${P.minpc}`,
`<p class="formula">P(i) = exp(z<sub>i</sub> / T) / Σ<sub>j</sub> exp(z<sub>j</sub> / T)</p>
<ul><li><b>T → 0:</b> greedy (the formula cannot be evaluated at T = 0: it is the limit)</li><li><b>T = 1:</b> original distribution</li><li><b>T &gt; 1:</b> flatter and more random</li><li><b>T → ∞:</b> tends to uniform</li></ul>
<p><b>Top-k:</b> keep the k most likely tokens, renormalised. k = 1 equals greedy; values such as 40–50 are common.</p>
<p><b>Top-p (nucleus):</b> sort the tokens and keep the smallest group whose sum reaches p. If the first three reach 92% and p = 0.9, sample among those three (or fewer, if two already suffice).</p>
<p><b>Min-p:</b> drop tokens whose probability is below p<sub>base</sub> × the maximum probability. The authors’ claimed advantages have been disputed by a later analysis.</p>
<p><b>Starting points, not rules:</b> low temperature for precise tasks, higher for creative writing. Defaults differ between services, and some reasoning models do not let you change them. T = 0 does not guarantee identical answers on every service.</p>${P.fan}${P.nucleus}${P.minp}${P.minpc}`) },

contesto: { title: T('🪟 Finestra di contesto e KV cache', '🪟 Context window and KV cache'), body: T(
`<p>La <b>context window</b> è il numero massimo di token considerati insieme (di norma input e output). Valori al lancio:</p>
<ul><li>GPT-3 (2020): 2.048</li><li>GPT-4 (2023): 8.192 o 32.768; GPT-4 Turbo: 128.000</li><li>Claude 3 (2024): 200.000</li><li>Gemini 1.5 Pro (2024): fino a 1 milione e poi 2</li><li>Llama 3.1 (2024): 128.000</li></ul>
<p>I modelli più nuovi possono avere limiti diversi.</p>
<p><b>Perché è un limite:</b> l’attention completa cresce come O(n²): raddoppiando i token, quel calcolo circa quadruplica.</p>
<p><b>KV cache:</b> si conservano Key e Value dei token già elaborati. Per ogni nuovo token si calcola solo la sua riga di attenzione: O(n) invece di rifare O(n²). Il prezzo è la memoria.</p>
<p><b>Lost in the Middle:</b> nei modelli studiati, le informazioni a metà di un contesto lungo erano recuperate peggio che all’inizio o alla fine.</p>
<p><b>In pratica:</b> riassumere i messaggi vecchi, recuperare solo i documenti utili (RAG), mettere le istruzioni importanti in evidenza.</p>${P.lost}${P.gpt3}`,
`<p>The <b>context window</b> is the maximum number of tokens considered together (usually input plus output). Values at launch:</p>
<ul><li>GPT-3 (2020): 2,048</li><li>GPT-4 (2023): 8,192 or 32,768; GPT-4 Turbo: 128,000</li><li>Claude 3 (2024): 200,000</li><li>Gemini 1.5 Pro (2024): up to 1 million, later 2</li><li>Llama 3.1 (2024): 128,000</li></ul>
<p>Newer models may have different limits.</p>
<p><b>Why it is limited:</b> full attention grows as O(n²): double the tokens and that computation roughly quadruples.</p>
<p><b>KV cache:</b> Keys and Values of processed tokens are stored. For each new token only its own row of attention is computed: O(n) instead of redoing O(n²). The price is memory.</p>
<p><b>Lost in the Middle:</b> in the models studied, information in the middle of a long context was retrieved less well than at the start or end.</p>
<p><b>In practice:</b> summarise old messages, retrieve only useful documents (RAG), make important instructions stand out.</p>${P.lost}${P.gpt3}`) },

prompt: { title: T('🎯 Prompt engineering', '🎯 Prompt engineering'), body: T(
`<p><b>System prompt:</b> istruzioni di fondo su ruolo, vincoli e tono. Es.: “Rispondi in modo formale e cita le fonti che ti fornisco”.</p>
<p><b>Zero-shot:</b> si chiede senza esempi. <b>Few-shot:</b> si mostrano alcuni esempi di ciò che si vuole; spesso aiuta, soprattutto sul formato.</p>
<p>Input: “felice” → “Il sole ride sui petali”<br>Input: “triste” → “La pioggia bagna i ricordi”<br>Input: “coraggioso” → ?</p>
<p><b>Chain-of-thought:</b> far scrivere i passaggi prima della risposta. Wei et al. lo mostrano con esempi; Kojima et al. con la frase “Let’s think step by step”. Utile in aritmetica e logica per molti modelli; quelli reasoning lo fanno già da sé.</p>
<p><b>Self-consistency:</b> si campionano più ragionamenti e si prende la risposta finale più frequente. <b>Tree of Thoughts:</b> si esplora un albero di passi, valutandoli e tornando indietro.</p>
<p><b>Ruoli:</b> aiutano a fissare tono e punto di vista, ma uno studio su domande fattuali non ha trovato miglioramenti dell’accuratezza.</p>
<p><b>Few-shot o fine-tuning?</b> Il primo non cambia i pesi; il secondo sì.</p>${P.cot}${P.zcot}${P.sc}${P.tot}${P.persona}`,
`<p><b>System prompt:</b> ground instructions on role, constraints and tone. E.g.: “Answer formally and cite the sources I give you”.</p>
<p><b>Zero-shot:</b> ask without examples. <b>Few-shot:</b> show some examples of what you want; it often helps, especially with format.</p>
<p>Input: “happy” → “The sun laughs on the petals”<br>Input: “sad” → “The rain soaks the memories”<br>Input: “brave” → ?</p>
<p><b>Chain-of-thought:</b> have the steps written before the answer. Wei et al. show it with examples; Kojima et al. with the phrase “Let’s think step by step”. Useful for arithmetic and logic in many models; reasoning models already do it themselves.</p>
<p><b>Self-consistency:</b> sample several reasoning paths and take the most frequent final answer. <b>Tree of Thoughts:</b> explore a tree of steps, evaluating and backtracking.</p>
<p><b>Roles:</b> they help set tone and point of view, but a study on factual questions found no accuracy gain.</p>
<p><b>Few-shot or fine-tuning?</b> The first leaves the weights alone; the second changes the model.</p>${P.cot}${P.zcot}${P.sc}${P.tot}${P.persona}`) },

allucinazioni: { title: T('🌀 Allucinazioni e panorama (inizio 2025)', '🌀 Hallucinations and landscape (early 2025)'), body: T(
`<p><b>Allucinazioni:</b> testo plausibile ma falso, detto con sicurezza.</p>
<p><b>Perché:</b> l’obiettivo di addestramento premia il testo probabile, non quello verificato; alcuni fatti compaiono raramente nei dati; i dati contengono errori e invecchiano; molte valutazioni premiano il tirare a indovinare più dell’ammettere incertezza.</p>
<p><b>Mitigazioni</b> (nessuna è una garanzia): ${term('RAG')}, citazioni verificabili, strumenti, passaggi di verifica, permettere di dire “non lo so”.</p>
<p><b>RLHF:</b> persone confrontano risposte, un modello di ricompensa impara le preferenze e il modello viene ottimizzato. Nato prima degli LLM, reso celebre per i modelli che seguono istruzioni da InstructGPT (2022). <b>DPO</b> ottimizza direttamente sulle coppie di preferenze, senza reward model separato.</p>
<p><b>LoRA:</b> i pesi originali restano congelati e si addestrano piccole matrici a basso rango, spesso meno dell’1% dei parametri (dipende da rango e modello).</p>
<p><b>MoE:</b> un router attiva pochi esperti per token (in Mixtral 8x7B, 2 su 8 in ogni strato MoE). L’idea precede di anni Mixtral.</p>
<p><b>Multimodali</b> (es. GPT-4o e Gemini con testo, immagini, audio; Claude con testo e immagini). <b>Agenti:</b> modelli che usano strumenti in più passi. <b>Reasoning:</b> più calcolo in fase di risposta (OpenAI o1, DeepSeek-R1).</p>
<p><b>Modelli open-weight di inizio 2025:</b> Llama 3.x, Qwen 2.5, Gemma 2, DeepSeek V3, alcuni Mistral. I piccoli girano su un PC; i più grandi richiedono server.</p>
<p><b>Capiscono?</b> È un dibattito aperto, che la Stanza Cinese di Searle anticipa di decenni.</p>${P.why}${P.rag}${P.rlhf}${P.instruct}${P.dpo}${P.lora}${P.moe}${P.mixtral}${P.searle}`,
`<p><b>Hallucinations:</b> plausible but false text, stated with confidence.</p>
<p><b>Why:</b> the training objective rewards likely text, not verified text; some facts are rare in the data; data contains errors and ages; many evaluations reward guessing over admitting uncertainty.</p>
<p><b>Mitigations</b> (none is a guarantee): ${term('RAG')}, checkable citations, tools, verification steps, allowing “I don’t know”.</p>
<p><b>RLHF:</b> people compare answers, a reward model learns the preferences and the model is optimised against it. It predates LLMs and was popularised for instruction-following models by InstructGPT (2022). <b>DPO</b> optimises directly on preference pairs, with no separate reward model.</p>
<p><b>LoRA:</b> original weights stay frozen and small low-rank matrices are trained, often under 1% of the parameters (depending on rank and model).</p>
<p><b>MoE:</b> a router activates a few experts per token (in Mixtral 8x7B, 2 of 8 in each MoE layer). The idea is years older than Mixtral.</p>
<p><b>Multimodal</b> (e.g. GPT-4o and Gemini with text, images, audio; Claude with text and images). <b>Agents:</b> models using tools over several steps. <b>Reasoning:</b> more computation at answer time (OpenAI o1, DeepSeek-R1).</p>
<p><b>Open-weight models in early 2025:</b> Llama 3.x, Qwen 2.5, Gemma 2, DeepSeek V3, some Mistral models. Small ones run on a PC; the largest need servers.</p>
<p><b>Do they understand?</b> An open debate, anticipated by decades by Searle’s Chinese Room.</p>${P.why}${P.rag}${P.rlhf}${P.instruct}${P.dpo}${P.lora}${P.moe}${P.mixtral}${P.searle}`) },

addio: { title: T('💌 L’Ultima Inferenza', '💌 The Last Inference'), body: T(
`<p>Hai attraversato gli strati dell’anima di Aurelio: token, probabilità, attention, contesto, prompt, allucinazioni.</p>
<p>Un LLM impara a prevedere. Se quella previsione, quando è molto buona, sia comprensione è una domanda ancora aperta.</p>
<p>La favola dice che Aurelio vive nella macchina. La realtà è più umile: un modello addestrato sui suoi scritti ne imita la voce, non è lui. Ma ricordare qualcuno attraverso le sue parole resta una cosa bellissima. 🌸</p>
<p><b>Grazie per aver attraversato il Giardino dell’Anima.</b></p>`,
`<p>You have crossed the layers of Aurelio’s soul: tokens, probabilities, attention, context, prompts, hallucinations.</p>
<p>An LLM learns to predict. Whether very good prediction amounts to understanding is still an open question.</p>
<p>The fairy tale says Aurelio lives in the machine. Reality is humbler: a model trained on his writing imitates his voice, it is not him. Yet remembering someone through their words is still a beautiful thing. 🌸</p>
<p><b>Thank you for crossing the Garden of the Soul.</b></p>`) }
};
})();
