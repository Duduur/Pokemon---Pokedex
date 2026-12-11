// ---------- PokéQuiz: nomear todos os Pokémon ----------
// Os quadros de cada desafio vêm de /api/quiz (quiz.py). A conferência das respostas
// acontece aqui, na hora, para não fazer uma requisição a cada tecla digitada.
// Cada quadro é um Pokémon e pode ter várias formas, que se alternam depois de reveladas.

// Mesmas cores dos botões de tipo da Pokédex (script.js)
const CORES_FILTRO = {
    normal: "#b5b39f", fogo: "#ff6a13", agua: "#3b79f0", planta: "#16b838",
    eletrico: "#f2c200", gelo: "#1fbfe6", lutador: "#b5121b", veneno: "#b81fbd",
    terrestre: "#d69a52", voador: "#a08ee8", psiquico: "#ff2d77", inseto: "#8cc71c",
    pedra: "#5e4433", fantasma: "#6b2f8f", dragao: "#1a3fa6", sombrio: "#2e3d5c",
    aco: "#4f8a8a", fada: "#f2709f"
};

const INTERVALO_FORMAS = 1500; // ms entre uma forma e outra

const campoResposta = document.getElementById("quiz-resposta");
const textoAcertos = document.getElementById("quiz-acertos");
const textoTotal = document.getElementById("quiz-total");
const textoTempo = document.getElementById("quiz-tempo");
const textoStatus = document.getElementById("quiz-status");
const barraProgresso = document.querySelector("#quiz-progresso span");
const areaSecoes = document.getElementById("quiz-secoes");
const botoesModo = document.querySelectorAll(".quiz-modo");
const areaTipos = document.getElementById("quiz-opcoes");
const botoesTipo = areaTipos.querySelectorAll(".quiz-opcao");
const botaoDesistir = document.getElementById("quiz-desistir");
const botaoReiniciar = document.getElementById("quiz-reiniciar");
const chaveAlternar = document.getElementById("quiz-alternar");

let modo = "completo";          // "Todos os Pokémon": espécies, formas, Megas e Gigantamax
let valor = "";
let quadros = [];               // quadros do desafio atual, na ordem das seções
let porChave = new Map();       // chave da espécie -> posições em "quadros"
let acertados = new Set();      // posições já reveladas
let elementos = [];             // <li> de cada quadro
let contadoresSecao = new Map(); // seção -> { elemento, contador, acertos, total }
let inicio = null;
let relogio = null;
let terminado = false;
let consulta = 0;               // descarta respostas antigas ao trocar de desafio rápido
let sufixoPendente = false;     // "Mega Charizard" já acertou: descarta o " X" / " Y" digitado em seguida
let passoFormas = 0;
// Só visual (nada conta como acerto nem é salvo)
let shinyTodos = false;         // "Shiny: todos": sprites shiny nos quadros revelados
let modoSilhueta = false;       // "?" nos quadros ocultos; "," revela silhuetas
let silhuetas = new Set();      // posições com a silhueta revelada (valem até desligar o modo ou trocar de desafio)

// ---------- Funções auxiliares ----------
function normalizar(texto) {
    return texto.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
}

function escapar(texto) {
    const div = document.createElement("div");
    div.textContent = texto;
    return div.innerHTML;
}

function formatarNumero(numero) {
    return "Nº " + String(numero).padStart(4, "0");
}

function formatarTempo(milissegundos) {
    const total = Math.floor(milissegundos / 1000);
    const horas = Math.floor(total / 3600);
    const minutos = String(Math.floor(total / 60) % 60).padStart(2, "0");
    const segundos = String(total % 60).padStart(2, "0");
    return horas ? `${horas}:${minutos}:${segundos}` : `${minutos}:${segundos}`;
}

// ---------- Mesma regra de normalizar_nome (jogo.py) ----------
// Mantenha as duas iguais: o servidor calcula a chave de cada Pokémon com a versão em Python.
function somenteLetrasENumeros(texto) {
    return [...texto].filter((c) => /[\p{L}\p{N}]/u.test(c)).join("");
}

function normalizarNome(nome) {
    nome = nome.trim().toLowerCase();
    if (!nome) return "";
    nome = nome.replaceAll("♀", "f").replaceAll("♂", "m").replaceAll("é", "e");
    nome = nome.replaceAll("-mega-x", "-megax").replaceAll("-mega-y", "-megay");

    for (const regiao of ["alola", "galar", "hisui", "paldea"]) {
        if (nome.startsWith(regiao + " ")) {
            return somenteLetrasENumeros(nome.slice(regiao.length + 1)) + "-" + regiao;
        }
        if (nome.endsWith("-" + regiao) || nome.endsWith(" " + regiao)) {
            return somenteLetrasENumeros(nome.slice(0, -(regiao.length + 1))) + "-" + regiao;
        }
    }

    if (nome.startsWith("mega ")) {
        nome = nome.slice(5);
        if (nome.endsWith(" x") || nome.endsWith(" y")) {
            return nome.slice(0, -2).replaceAll(" ", "") + "-mega" + nome.at(-1);
        }
        return nome.replaceAll(" ", "") + "-mega";
    }

    if (nome.startsWith("gigantamax ")) {
        return nome.slice(11).replaceAll(" ", "") + "-gmax";
    }

    for (const forma of ["megax", "megay", "mega", "gmax"]) {
        if (nome.endsWith("-" + forma)) {
            return somenteLetrasENumeros(nome.slice(0, -(forma.length + 1))) + "-" + forma;
        }
    }

    return somenteLetrasENumeros(nome);
}

// Mesma regra de chave_resposta (quiz.py): a espécie, sem a forma
function chaveResposta(texto) {
    return normalizarNome(texto).split("-")[0];
}

// ---------- Escolha do desafio ----------
for (const botao of botoesTipo) {
    botao.style.setProperty("--cor", CORES_FILTRO[normalizar(botao.dataset.valor)]);
}

function atualizarBotoesModo() {
    for (const botao of botoesModo) {
        const ativo = botao.dataset.modo === modo &&
            (botao.dataset.valor === undefined || botao.dataset.valor === valor);
        botao.setAttribute("aria-pressed", String(ativo));
    }
    for (const botao of botoesTipo) {
        botao.setAttribute("aria-pressed", String(modo === "tipo" && botao.dataset.valor === valor));
    }
    areaTipos.hidden = modo !== "tipo";
}

function partidaEmAndamento() {
    return acertados.size > 0 && !terminado;
}

function trocarDesafio(novoModo, novoValor = "") {
    if (novoModo === modo && novoValor === valor) return;
    // "Por tipo" só abre a lista de tipos; o desafio começa ao escolher um
    if (novoModo === "tipo" && !novoValor) {
        if (modo === "tipo") return;
        areaTipos.hidden = false;
        botoesTipo[0].focus();
        return;
    }
    if (partidaEmAndamento() && !confirm("Trocar de desafio? O progresso desta partida será perdido.")) return;

    modo = novoModo;
    valor = novoValor;
    atualizarBotoesModo();
    carregarDesafio();
}

// ---------- Comunicação com o back-end ----------
async function carregarDesafio() {
    const id = ++consulta;
    pararRelogio();
    campoResposta.disabled = true;
    botaoDesistir.disabled = true;
    mostrarStatus("Carregando desafio...");

    const parametros = new URLSearchParams({ modo });
    if (valor) parametros.set("valor", valor);

    try {
        const resposta = await fetch("/api/quiz?" + parametros);
        const dados = await resposta.json();
        if (id !== consulta) return;
        if (!resposta.ok) {
            quadros = [];
            montarTela();
            mostrarStatus(dados.erro || "Não foi possível carregar o desafio.", "erro");
            return;
        }
        quadros = dados.quadros;
    } catch {
        if (id !== consulta) return;
        quadros = [];
        montarTela();
        mostrarStatus("Não foi possível conectar ao servidor.", "erro");
        return;
    }

    montarTela();
    campoResposta.disabled = false;
    botaoDesistir.disabled = false;
    campoResposta.value = "";
    campoResposta.focus({ preventScroll: true });
    mostrarStatus("Digite o nome de um Pokémon para começar. O tempo começa na primeira letra.");
}

// ---------- Tela ----------
function montarTela() {
    porChave = new Map();
    acertados = new Set();
    silhuetas = new Set(); // desafio novo: as silhuetas do anterior não valem
    elementos = [];
    contadoresSecao = new Map();
    inicio = null;
    terminado = false;
    sufixoPendente = false;
    textoTempo.textContent = "00:00";
    areaSecoes.innerHTML = "";

    const listas = new Map();
    quadros.forEach((quadro, indice) => {
        if (!porChave.has(quadro.chave)) porChave.set(quadro.chave, []);
        porChave.get(quadro.chave).push(indice);

        if (!listas.has(quadro.secao)) {
            const secao = document.createElement("section");
            secao.className = "quiz-secao";
            secao.innerHTML = `
                <h2 class="quiz-secao-titulo">
                    <span>${escapar(quadro.secao)}</span>
                    <small class="quiz-secao-contador"></small>
                </h2>
                <ul class="quiz-grade"></ul>`;
            areaSecoes.appendChild(secao);
            listas.set(quadro.secao, secao.querySelector(".quiz-grade"));
            contadoresSecao.set(quadro.secao, {
                elemento: secao, contador: secao.querySelector(".quiz-secao-contador"), acertos: 0, total: 0
            });
        }
        contadoresSecao.get(quadro.secao).total++;

        const elemento = document.createElement("li");
        elemento.className = "quiz-quadro";
        listas.get(quadro.secao).appendChild(elemento);
        elementos.push(elemento);
        desenharOculto(indice);
    });

    for (const secao of contadoresSecao.values()) atualizarSecao(secao);
    // Uma seção só (ex.: Gen 1): ocupa a largura toda
    areaSecoes.classList.toggle("uma-secao", listas.size === 1);
    textoTotal.textContent = quadros.length;
    atualizarPlacar();
}

// ---------- Quadro ainda não nomeado ----------
// Normal: Pokébola apagada. Modo silhueta: "?" e, depois de revelada (tecla "," ou
// "Mostrar todas"), a sombra do sprite estático: o PNG com filter: brightness(0) no CSS.
function desenharOculto(indice) {
    const elemento = elementos[indice];
    const forma = quadros[indice].formas[0];
    elemento.classList.remove("oculto", "silhueta", "sem-sombra");

    if (modoSilhueta && silhuetas.has(indice)) {
        const sombra = document.createElement("img");
        sombra.className = "quiz-sombra";
        sombra.alt = "";
        sombra.decoding = "async";
        sombra.loading = "lazy"; // "Mostrar todas" pode criar mais de mil: baixa só as perto da tela
        // Sem PNG estático (erro ou sem resposta): tenta o GIF, também escurecido; sem nenhum, volta ao "?"
        const desistir = () => {
            if (forma.foto && sombra.getAttribute("src") !== forma.foto) {
                sombra.src = forma.foto;
                vigiarCarregamento(sombra, desistir);
            } else {
                clearTimeout(sombra.vigia);
                if (sombra.isConnected) desenharInterrogacao(elemento, true);
            }
        };
        sombra.addEventListener("error", desistir);
        sombra.addEventListener("load", () => clearTimeout(sombra.vigia));
        sombra.src = forma.foto_estatica || forma.foto;
        vigiarCarregamento(sombra, desistir);
        elemento.replaceChildren(sombra);
        elemento.classList.add("silhueta");
        elemento.setAttribute("aria-label", "Silhueta de um Pokémon ainda não nomeado");
    } else if (modoSilhueta) {
        desenharInterrogacao(elemento);
        elemento.setAttribute("aria-label", "Pokémon oculto");
    } else {
        elemento.innerHTML = '<span class="quiz-pokebola" aria-hidden="true"></span>';
        elemento.setAttribute("aria-label", "Pokémon ainda não nomeado");
    }
    elemento.removeAttribute("title");
}

function desenharInterrogacao(elemento, semSombra = false) {
    elemento.innerHTML = '<span class="quiz-interrogacao" aria-hidden="true">?</span>';
    elemento.classList.add("oculto");
    elemento.classList.toggle("sem-sombra", semSombra);
}

function atualizarSecao(secao) {
    secao.contador.textContent = `${secao.acertos} / ${secao.total}`;
    secao.elemento.classList.toggle("completa", secao.acertos === secao.total);
}

function atualizarPlacar() {
    textoAcertos.textContent = acertados.size;
    const porcentagem = quadros.length ? (acertados.size / quadros.length) * 100 : 0;
    barraProgresso.style.width = `${porcentagem}%`;
    atualizarBarraSilhueta();
}

function mostrarStatus(texto, tipo = "") {
    textoStatus.textContent = texto;
    textoStatus.className = "quiz-status" + (tipo ? " " + tipo : "");
}

// Sprites a tentar, em ordem. Estático (gen5) primeiro: são centenas na tela; se faltar, o GIF.
// Com "Shiny: todos", tenta o shiny antes e, se ele não existir, cai no normal.
function urlsDaForma(forma, shiny = shinyTodos) {
    const normais = [forma.foto_estatica, forma.foto];
    return (shiny ? [forma.foto_shiny_estatica, forma.foto_shiny, ...normais] : normais).filter(Boolean);
}

// Alguns PNGs do Showdown ficam pendurados sem responder (ex.: gen5/charmander.png), e aí o
// "error" nunca dispara. Se a imagem já está na tela e não carregou nesse tempo, tenta a próxima URL.
// Fora da tela (lazy ou forma escondida) o download nem começou: espera ela aparecer.
// O tempo é folgado: com uma geração inteira na tela, os PNGs esperam na fila do navegador.
const ESPERA_SPRITE = 12000; // ms

function vigiarCarregamento(imagem, desistir) {
    clearTimeout(imagem.vigia);
    imagem.vigia = setTimeout(function conferir() {
        if (!imagem.isConnected || imagem.complete) return;
        const caixa = imagem.getBoundingClientRect();
        const naTela = !imagem.hidden && caixa.width > 0 && caixa.bottom > 0 && caixa.top < window.innerHeight;
        if (naTela) desistir();
        else imagem.vigia = setTimeout(conferir, ESPERA_SPRITE);
    }, ESPERA_SPRITE);
}

function aplicarUrls(imagem, urls) {
    imagem.dataset.urls = JSON.stringify(urls);
    imagem.dataset.tentativa = "0";
    imagem.src = urls[0];
    vigiarCarregamento(imagem, () => tentarProximaUrl(imagem));
}

function tentarProximaUrl(imagem) {
    const urls = JSON.parse(imagem.dataset.urls || "[]");
    const proxima = Number(imagem.dataset.tentativa) + 1;
    if (proxima < urls.length) {
        imagem.dataset.tentativa = String(proxima);
        imagem.src = urls[proxima];
        vigiarCarregamento(imagem, () => tentarProximaUrl(imagem));
        return;
    }
    clearTimeout(imagem.vigia);
    // Sem sprite: iniciais da espécie (o nome completo fica no title)
    const texto = document.createElement("span");
    texto.className = "quiz-sem-sprite";
    texto.textContent = imagem.chaveQuadro.slice(0, 2);
    texto.hidden = imagem.hidden;
    imagem.replaceWith(texto);
}

// Uma imagem por forma
function criarImagem(forma, quadro) {
    const imagem = document.createElement("img");
    imagem.alt = forma.nome;
    imagem.loading = "lazy";
    imagem.classList.add("quiz-sprite");
    imagem.addEventListener("error", () => tentarProximaUrl(imagem));
    imagem.addEventListener("load", () => clearTimeout(imagem.vigia));
    imagem.formaQuiz = forma;
    imagem.chaveQuadro = quadro.chave;
    aplicarUrls(imagem, urlsDaForma(forma));
    return imagem;
}

function mostrarQuadro(indice, classe) {
    const quadro = quadros[indice];
    const elemento = elementos[indice];

    elemento.innerHTML = "";
    elemento.classList.remove("oculto", "silhueta", "sem-sombra", "silhueta-surgindo");
    quadro.formas.forEach((forma, posicao) => {
        const imagem = criarImagem(forma, quadro);
        imagem.hidden = posicao !== 0;
        elemento.appendChild(imagem);
    });
    elemento.classList.add(classe);
    elemento.classList.toggle("e-shiny", shinyTodos);
    elemento.classList.toggle("varias-formas", quadro.formas.length > 1);
    if (quadro.formas.length > 1) elemento.dataset.formas = quadro.formas.length;
    mostrarForma(indice, 0);
}

function mostrarForma(indice, posicao) {
    const quadro = quadros[indice];
    const elemento = elementos[indice];
    const forma = quadro.formas[posicao];
    [...elemento.children].forEach((filho, i) => (filho.hidden = i !== posicao));
    elemento.title = `${formatarNumero(quadro.numero_pokedex)} · ${forma.nome}`;
    elemento.setAttribute("aria-label", forma.nome);
}

// Alterna as formas de todos os quadros revelados ao mesmo tempo
setInterval(() => {
    if (!chaveAlternar.checked) return;
    passoFormas++;
    elementos.forEach((elemento, indice) => {
        const total = quadros[indice].formas.length;
        if (total > 1 && elemento.classList.contains("varias-formas") && elemento.children.length === total) {
            mostrarForma(indice, passoFormas % total);
        }
    });
}, INTERVALO_FORMAS);

chaveAlternar.addEventListener("change", () => {
    // Desligado: volta todos para a forma principal
    if (!chaveAlternar.checked) {
        elementos.forEach((elemento, indice) => {
            if (elemento.classList.contains("varias-formas")) mostrarForma(indice, 0);
        });
    }
});

// ---------- Partida ----------
function iniciarRelogio() {
    if (inicio !== null) return;
    inicio = Date.now();
    relogio = setInterval(() => (textoTempo.textContent = formatarTempo(Date.now() - inicio)), 250);
}

function pararRelogio() {
    clearInterval(relogio);
    relogio = null;
}

function conferirResposta() {
    if (terminado) return;
    const chave = chaveResposta(campoResposta.value);
    if (!chave) return;

    const indices = porChave.get(chave);
    if (!indices) return;

    const novos = indices.filter((indice) => !acertados.has(indice));
    // Já nomeado: o texto continua no campo (ex.: "Mew" já foi, a pessoa segue digitando "Mewtwo")
    if (novos.length === 0) return;

    for (const indice of novos) {
        acertados.add(indice);
        mostrarQuadro(indice, "acertou");
        const secao = contadoresSecao.get(quadros[indice].secao);
        secao.acertos++;
        atualizarSecao(secao);
    }

    sufixoPendente = /^\s*mega\s/i.test(campoResposta.value);
    campoResposta.value = "";
    atualizarPlacar();

    // Nome de cada quadro revelado e a seção onde apareceu
    const nomes = novos.map((indice) => {
        const quadro = quadros[indice];
        return novos.length > 1 ? `${quadro.formas[0].nome} (${quadro.secao})` : quadro.formas[0].nome;
    });
    mostrarStatus(`${nomes.join(", ")}!`, "acerto");

    if (acertados.size === quadros.length) terminar(true);
}

function terminar(venceu) {
    terminado = true;
    pararRelogio();
    const tempo = inicio === null ? "00:00" : formatarTempo(Date.now() - inicio);
    textoTempo.textContent = tempo;
    campoResposta.disabled = true;
    botaoDesistir.disabled = true;
    atualizarBarraSilhueta(); // fim de jogo: não sobra quadro para revelar

    if (venceu) {
        mostrarStatus(`Parabéns! Você nomeou todos os ${quadros.length} Pokémon em ${tempo}.`, "vitoria");
        return;
    }

    // Revela os que faltaram
    quadros.forEach((_, indice) => {
        if (!acertados.has(indice)) mostrarQuadro(indice, "faltou");
    });
    mostrarStatus(`Você nomeou ${acertados.size} de ${quadros.length} Pokémon em ${tempo}. ` +
                  "Os que faltaram aparecem em destaque.", "erro");
}

// ---------- "Shiny: todos" e modo silhueta ----------
const botaoShinyTodos = document.getElementById("quiz-shiny-todos");
const botaoSilhueta = document.getElementById("quiz-silhueta");
const barraSilhueta = document.getElementById("quiz-barra-silhueta");
const botaoMostrarSilhuetas = document.getElementById("quiz-mostrar-silhuetas");
const textoSilhuetas = document.getElementById("quiz-silhuetas-progresso");
const barraSilhuetas = document.getElementById("quiz-silhuetas-barra");
const TROCA_SHINY = 300;   // ms: o sprite troca no auge do brilho (acompanha o quiz.css)
const DURACAO_SHINY = 800; // ms

// A chave (bolinha que desliza) é desenhada no CSS a partir do aria-pressed
function marcarChave(botao, ligado) {
    botao.setAttribute("aria-pressed", String(ligado));
}

function reduzirMovimento() {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function quadroNaTela(elemento) {
    const caixa = elemento.getBoundingClientRect();
    return caixa.bottom > 0 && caixa.top < window.innerHeight;
}

function revelado(elemento) {
    return elemento.classList.contains("acertou") || elemento.classList.contains("faltou");
}

// Troca os sprites de um quadro revelado (todas as formas). Os quadros na tela brilham e
// trocam no auge do brilho; os demais trocam na hora (podem ser mais de mil).
function trocarShinyQuadro(elemento, animar) {
    // Sem repetir a animação de entrada do sprite quando o brilho termina
    for (const imagem of elemento.querySelectorAll("img.quiz-sprite")) imagem.classList.add("sem-entrada");
    const trocar = () => {
        for (const imagem of elemento.querySelectorAll("img.quiz-sprite")) {
            aplicarUrls(imagem, urlsDaForma(imagem.formaQuiz));
        }
        elemento.classList.toggle("e-shiny", shinyTodos);
    };
    clearTimeout(elemento.trocaShiny);
    clearTimeout(elemento.fimShiny);
    elemento.classList.remove("brilho-ativando", "brilho-desativando");
    if (!animar || reduzirMovimento()) {
        trocar();
        return;
    }
    void elemento.offsetWidth; // reinicia a animação em cliques seguidos
    elemento.classList.add(shinyTodos ? "brilho-ativando" : "brilho-desativando");
    elemento.trocaShiny = setTimeout(trocar, TROCA_SHINY);
    elemento.fimShiny = setTimeout(() => elemento.classList.remove("brilho-ativando", "brilho-desativando"),
                                   DURACAO_SHINY);
}

function alternarShinyTodos() {
    shinyTodos = !shinyTodos;
    marcarChave(botaoShinyTodos, shinyTodos);
    botaoShinyTodos.title = shinyTodos ? "Voltar ao sprite normal" : "Mostrar o sprite shiny em todos os Pokémon revelados";
    for (const elemento of elementos) {
        if (revelado(elemento)) trocarShinyQuadro(elemento, quadroNaTela(elemento));
    }
}

// Quadros que ainda podem ganhar silhueta: não nomeados, sem silhueta, com a partida aberta
function quadrosOcultos() {
    if (!modoSilhueta || terminado) return [];
    return elementos.map((_, indice) => indice)
        .filter((indice) => !acertados.has(indice) && !silhuetas.has(indice));
}

function atualizarBarraSilhueta() {
    barraSilhueta.hidden = !modoSilhueta;
    if (!modoSilhueta) return;
    const ocultos = quadrosOcultos().length;
    const reveladas = [...silhuetas].filter((indice) => !acertados.has(indice)).length;
    textoSilhuetas.innerHTML = quadros.length
        ? `<b>${reveladas}</b> ${reveladas === 1 ? "revelada" : "reveladas"} · <b>${ocultos}</b> ${ocultos === 1 ? "oculto" : "ocultos"}`
        : "";
    const total = reveladas + ocultos;
    barraSilhuetas.style.width = total ? `${(reveladas / total) * 100}%` : "0%";
    botaoMostrarSilhuetas.disabled = ocultos === 0;
}

function alternarModoSilhueta() {
    modoSilhueta = !modoSilhueta;
    marcarChave(botaoSilhueta, modoSilhueta);
    // Ao desligar, as silhuetas também somem: religar começa com todos em "?"
    if (!modoSilhueta) silhuetas.clear();
    elementos.forEach((elemento, indice) => {
        if (!revelado(elemento)) desenharOculto(indice);
    });
    atualizarBarraSilhueta();
}

function revelarSilhueta(indice) {
    silhuetas.add(indice);
    desenharOculto(indice);
}

function revelarSilhuetaAleatoria() {
    const ocultos = quadrosOcultos();
    if (!ocultos.length) {
        mostrarStatus(terminado || !quadros.length
            ? "Não há Pokémon ocultos nesta partida."
            : "Todas as silhuetas desta partida já foram reveladas.");
        return;
    }
    const indice = ocultos[Math.floor(Math.random() * ocultos.length)];
    revelarSilhueta(indice);
    // Destaca o quadro no lugar dele; rola só se estiver fora da tela
    const elemento = elementos[indice];
    elemento.classList.remove("silhueta-surgindo");
    void elemento.offsetWidth;
    elemento.classList.add("silhueta-surgindo");
    elemento.scrollIntoView({ block: "nearest", behavior: reduzirMovimento() ? "auto" : "smooth" });
    atualizarBarraSilhueta();
}

function mostrarTodasSilhuetas() {
    for (const indice of quadrosOcultos()) revelarSilhueta(indice);
    atualizarBarraSilhueta();
}

// A tecla "," só vale fora de campos (input, textarea, select): no campo de resposta ela é digitada
function focoEmCampo(alvo) {
    return alvo instanceof Element
        && Boolean(alvo.closest("input, textarea, select, [contenteditable]:not([contenteditable='false'])"));
}

document.addEventListener("keydown", (evento) => {
    if (evento.key !== "," || !modoSilhueta) return;
    if (evento.ctrlKey || evento.metaKey || evento.altKey || evento.repeat) return;
    if (focoEmCampo(evento.target) || focoEmCampo(document.activeElement)) return;
    evento.preventDefault();
    revelarSilhuetaAleatoria();
});

botaoShinyTodos.addEventListener("click", alternarShinyTodos);
botaoSilhueta.addEventListener("click", alternarModoSilhueta);
botaoMostrarSilhuetas.addEventListener("click", mostrarTodasSilhuetas);

// ---------- Eventos ----------
campoResposta.addEventListener("input", () => {
    if (sufixoPendente && /^\s*[xy]?\s*$/i.test(campoResposta.value)) {
        // Só o espaço e o X/Y da Mega já revelada: limpa sem contar como resposta
        if (campoResposta.value.trim()) sufixoPendente = false;
        campoResposta.value = "";
        return;
    }
    sufixoPendente = false;
    if (campoResposta.value.trim()) iniciarRelogio();
    conferirResposta();
});

campoResposta.addEventListener("keydown", (evento) => {
    if (evento.key === "Escape") campoResposta.value = "";
});

botaoDesistir.addEventListener("click", () => {
    if (acertados.size === 0 || confirm("Desistir e ver os Pokémon que faltaram?")) terminar(false);
});

botaoReiniciar.addEventListener("click", () => {
    if (partidaEmAndamento() && !confirm("Reiniciar a partida? O progresso será perdido.")) return;
    carregarDesafio();
});

for (const botao of botoesModo) {
    botao.addEventListener("click", () => trocarDesafio(botao.dataset.modo, botao.dataset.valor || ""));
}

for (const botao of botoesTipo) {
    botao.addEventListener("click", () => trocarDesafio("tipo", botao.dataset.valor));
}

document.getElementById("botao-topo").addEventListener("click", () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
});

// Ao sair no meio de uma partida, o navegador pergunta antes de fechar a página
window.addEventListener("beforeunload", (evento) => {
    if (partidaEmAndamento()) evento.preventDefault();
});

// ---------- Inicialização ----------
atualizarBotoesModo();
carregarDesafio();
