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
let modoSilhueta = false;       // "Silhuetas": todos os quadros ainda não nomeados mostram a sombra
let modoVirgula = false;        // botão ",": cada "," mostra a sombra de um quadro oculto ao acaso
let silhuetasVirgula = new Set(); // posições com a sombra mostrada pela "," (até desligar ou trocar de desafio)

// Modo por tipo: um tipo por vez, só com as espécies do desafio (Megas, Gigantamax e formas
// regionais ficam de fora). Cada espécie ganha um quadro em cada um dos seus tipos; nomear
// revela todos, então um Pokémon de dois tipos não é cobrado de novo no segundo.
const ORDEM_TIPOS = [...botoesTipo].map((botao) => botao.dataset.valor); // ordem fixa (TIPOS_API)
const CHAVE_SESSAO = "pokequiz-modo-tipo"; // estado no sessionStorage: nada vai para o servidor
let porTipo = false;
let quadrosDesafio = [];        // quadros como vieram de /api/quiz
let filaTipos = [];             // tipos com Pokémon faltando; o primeiro é o tipo atual
let tipoAtual = null;
let especiesAcertadas = new Set(); // chaves nomeadas (um Pokémon de dois tipos conta uma vez)
let totalEspecies = 0;
let avisoTipo = false;          // o status mostra "Esse Pokémon não é do tipo..."
let carregando = false;
let partidaSalva = null;        // partida do modo por tipo a retomar (mesma aba, depois de recarregar)

// Colunas da tela, vindas de /api/quiz (COLUNAS_SECOES do quiz.py)
let colunasTela = [];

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
    partidaSalva = null;
    atualizarBotoesModo();
    carregarDesafio();
}

// ---------- Comunicação com o back-end ----------
async function carregarDesafio() {
    const id = ++consulta;
    carregando = true;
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
        carregando = false;
        if (!resposta.ok) {
            quadrosDesafio = quadros = [];
            montarTela();
            mostrarStatus(dados.erro || "Não foi possível carregar o desafio.", "erro");
            return;
        }
        quadrosDesafio = dados.quadros;
        colunasTela = Array.isArray(dados.colunas) ? dados.colunas : [];
    } catch {
        if (id !== consulta) return;
        carregando = false;
        quadrosDesafio = quadros = [];
        montarTela();
        mostrarStatus("Não foi possível conectar ao servidor.", "erro");
        return;
    }

    prepararPartida();
}

// Monta a partida com os quadros já carregados: normal ou, com o modo por tipo, um quadro
// por (tipo, espécie). Também usada ao ligar e desligar o modo, sem buscar de novo.
function prepararPartida() {
    pararRelogio();
    let aviso = "";
    quadros = quadrosDesafio;
    if (porTipo) {
        const porTipoQuadros = quadrosPorTipo(quadrosDesafio);
        if (porTipoQuadros.length) {
            quadros = porTipoQuadros;
        } else {
            porTipo = false;
            marcarChave(botaoPorTipo, false);
            aviso = "O modo por tipo usa as espécies: neste desafio não há nenhuma (Megas, Gigantamax " +
                    "e formas regionais ficam de fora). Ele foi desligado.";
        }
    }

    montarTela();
    if (porTipo) {
        iniciarFilaTipos();
        retomarPartidaSalva();
    }
    partidaSalva = null;
    mostrarSecoesDoTipo();
    atualizarPlacar();
    salvarSessao();

    campoResposta.disabled = false;
    botaoDesistir.disabled = false;
    campoResposta.value = "";
    campoResposta.focus({ preventScroll: true });
    if (aviso) mostrarStatus(aviso, "erro");
    else if (porTipo && especiesAcertadas.size) mostrarStatus(`Partida retomada. Tipo atual: ${tipoAtual}.`);
    else if (porTipo) mostrarStatus(`Modo por tipo: nomeie os Pokémon do tipo ${tipoAtual}. O tempo começa na primeira letra.`);
    else mostrarStatus("Digite o nome de um Pokémon para começar. O tempo começa na primeira letra.");
}

// Um quadro por tipo de cada espécie, na ordem de ORDEM_TIPOS. As formas que se alternam
// no quadro são só as que também têm aquele tipo (ex.: Rotom-Wash fica no Elétrico).
function quadrosPorTipo(lista) {
    const especies = lista.filter((quadro) => quadro.formas[0].categoria === "especie");
    const resultado = [];
    for (const tipo of ORDEM_TIPOS) {
        for (const quadro of especies) {
            const formas = quadro.formas.filter((forma) => forma.tipo1 === tipo || forma.tipo2 === tipo);
            if (formas[0] === quadro.formas[0]) resultado.push({ ...quadro, secao: tipo, formas });
        }
    }
    return resultado;
}

// ---------- Desempenho ----------
// Cards perto da tela (IntersectionObserver): só os quadros deles trocam de forma e brilham no
// shiny. Os outros (podem ser mais de mil) não gastam nada até aparecerem. O observador vigia os
// cards (uns 15), não os quadros: vigiar 1300 quadros custava mais que o que economizava.
const secoesVisiveis = new Set();
const observadorSecoes = "IntersectionObserver" in window
    ? new IntersectionObserver((entradas) => {
        for (const entrada of entradas) {
            if (entrada.isIntersecting) secoesVisiveis.add(entrada.target);
            else secoesVisiveis.delete(entrada.target);
        }
    }, { rootMargin: "200px 0px" })
    : null;

function estaVisivel(elemento) {
    return observadorSecoes ? secoesVisiveis.has(elemento.secaoQuadro) : quadroNaTela(elemento);
}

function* quadrosNaTela() {
    if (!observadorSecoes) {
        yield* elementos;
        return;
    }
    for (const secao of secoesVisiveis) yield* secao.quadrosDaSecao;
}

// Trabalho grande (revelar tudo, shiny, silhuetas) em pedaços, um por quadro de animação, para a
// tela não congelar. Os quadros visíveis vão primeiro. Trocar de desafio cancela o que falta.
let versaoTela = 0;
function emLotes(indices, fazer, tamanho = 60) {
    const versao = versaoTela;
    const ordem = [...indices].sort((a, b) => estaVisivel(elementos[b]) - estaVisivel(elementos[a]));
    let posicao = 0;
    const passo = () => {
        if (versao !== versaoTela) return;
        const fim = Math.min(posicao + tamanho, ordem.length);
        for (; posicao < fim; posicao++) fazer(ordem[posicao]);
        if (posicao < ordem.length) requestAnimationFrame(passo);
    };
    passo();
}

// ---------- Tela ----------
function montarTela() {
    versaoTela++;
    if (observadorSecoes) observadorSecoes.disconnect();
    secoesVisiveis.clear();
    porChave = new Map();
    acertados = new Set();
    silhuetasVirgula = new Set(); // desafio novo: as sombras sorteadas do anterior não valem
    especiesAcertadas = new Set();
    avisoTipo = false;
    filaTipos = [];
    tipoAtual = null;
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
            if (porTipo) {
                secao.classList.add("quiz-secao-tipo");
                secao.style.setProperty("--cor", CORES_FILTRO[normalizar(quadro.secao)]);
            }
            secao.innerHTML = `
                <h2 class="quiz-secao-titulo">
                    <span>${escapar(quadro.secao)}</span>
                    <small class="quiz-secao-contador"></small>
                </h2>
                <ul class="quiz-grade"></ul>`;
            areaSecoes.appendChild(secao);
            secao.quadrosDaSecao = [];
            if (observadorSecoes) observadorSecoes.observe(secao);
            listas.set(quadro.secao, secao.querySelector(".quiz-grade"));
            contadoresSecao.set(quadro.secao, {
                elemento: secao, contador: secao.querySelector(".quiz-secao-contador"), acertos: 0, total: 0
            });
        }
        contadoresSecao.get(quadro.secao).total++;

        const elemento = document.createElement("li");
        elemento.className = "quiz-quadro";
        elemento.indiceQuadro = indice;
        const secaoDoQuadro = contadoresSecao.get(quadro.secao).elemento;
        elemento.secaoQuadro = secaoDoQuadro;
        secaoDoQuadro.quadrosDaSecao.push(elemento);
        listas.get(quadro.secao).appendChild(elemento);
        elementos.push(elemento);
        desenharOculto(indice);
    });

    for (const secao of contadoresSecao.values()) atualizarSecao(secao);
    // Uma seção só (ex.: Gen 1) ou um tipo por vez: ocupa a largura toda
    areaSecoes.classList.toggle("uma-secao", listas.size === 1 || porTipo);
    organizarColunas();
    totalEspecies = new Set(quadros.map((quadro) => quadro.chave)).size;
    resumoTipos.hidden = true;
    resumoTipos.innerHTML = "";
    atualizarPlacar();
}

// ---------- Colunas ----------
// Cada coluna empilha as suas seções de cima para baixo, como em COLUNAS_SECOES (quiz.py):
// Kanto/Johto, Hoenn/Sinnoh, Unova/Kalos/Megas de Kalos e de ORAS, Alola/Galar/Gigantamax,
// Hisui/Paldea/Megas de Lumiose e Hyperspace. Seções fora do desenho vão numa coluna extra.
// Com uma seção só ou no modo por tipo, a tela fica como antes (fluxo normal).
function organizarColunas() {
    areaSecoes.classList.remove("em-colunas");
    if (porTipo || contadoresSecao.size < 2) return;
    const colunas = colunasTela.map((nomes) => nomes.filter((nome) => contadoresSecao.has(nome)));
    const usadas = new Set(colunas.flat());
    if (!usadas.size) return;
    const extras = [...contadoresSecao.keys()].filter((nome) => !usadas.has(nome));
    if (extras.length) colunas.push(extras);

    const fragmento = document.createDocumentFragment();
    const cheias = colunas.filter((nomes) => nomes.length);
    for (const nomes of cheias) {
        const coluna = document.createElement("div");
        coluna.className = "quiz-coluna";
        for (const nome of nomes) coluna.appendChild(contadoresSecao.get(nome).elemento);
        fragmento.appendChild(coluna);
    }
    areaSecoes.replaceChildren(fragmento);
    areaSecoes.style.setProperty("--colunas", cheias.length);
    areaSecoes.classList.add("em-colunas");
}

// ---------- Quadro ainda não nomeado ----------
// Normal: Pokébola apagada. Com "Silhuetas" ligado, todos mostram a sombra na hora: o PNG
// estático do Showdown com filter: brightness(0) no CSS; sem ele, o GIF (também escurecido);
// sem nenhum, um "?".
function desenharOculto(indice) {
    const elemento = elementos[indice];
    const forma = quadros[indice].formas[0];
    elemento.classList.remove("oculto", "silhueta", "sem-sombra");

    if (modoSilhueta || (modoVirgula && silhuetasVirgula.has(indice))) {
        // A sombra usa o PNG parado (pode ser a tela inteira); sem ele, a PokéAPI e os GIFs
        const fontes = [forma.foto_estatica, forma.foto_api, forma.foto, forma.foto_ani].filter(Boolean);
        if (!fontes.length) {
            desenharInterrogacao(elemento, true);
        } else {
            const sombra = document.createElement("img");
            sombra.className = "quiz-sombra";
            sombra.alt = "";
            sombra.decoding = "async";
            sombra.loading = "lazy"; // podem ser mais de mil: baixa só as perto da tela
            let tentativa = 0;
            const desistir = () => {
                tentativa++;
                if (tentativa < fontes.length) {
                    sombra.src = fontes[tentativa];
                    vigiarCarregamento(sombra, desistir);
                } else {
                    clearTimeout(sombra.vigia);
                    if (sombra.isConnected) desenharInterrogacao(elemento, true);
                }
            };
            sombra.addEventListener("error", desistir);
            sombra.addEventListener("load", () => clearTimeout(sombra.vigia));
            sombra.src = fontes[0];
            vigiarCarregamento(sombra, desistir);
            elemento.replaceChildren(sombra);
            elemento.classList.add("silhueta");
        }
        elemento.setAttribute("aria-label", "Silhueta de um Pokémon ainda não nomeado");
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

// No modo por tipo o placar conta espécies (um Pokémon de dois tipos tem dois quadros)
function atualizarPlacar() {
    const feitos = porTipo ? especiesAcertadas.size : acertados.size;
    const total = porTipo ? totalEspecies : quadros.length;
    textoAcertos.textContent = feitos;
    textoTotal.textContent = total;
    barraProgresso.style.width = `${total ? (feitos / total) * 100 : 0}%`;
    atualizarPainelTipo();
}

function mostrarStatus(texto, tipo = "") {
    textoStatus.textContent = texto;
    textoStatus.className = "quiz-status" + (tipo ? " " + tipo : "");
}

// Sprites a tentar, em ordem: o pixelado que se mexe (gen5ani); sem ele, o pixelado parado (gen5).
// Só quem não tem nenhum dos dois (Megas novas) usa o GIF dos jogos 3D ("ani") ou o PNG da PokéAPI.
// Com "Shiny: todos", tenta o shiny antes e, se ele não existir, cai no normal.
function urlsDaForma(forma, shiny = shinyTodos) {
    const normais = [forma.foto, forma.foto_estatica, forma.foto_ani, forma.foto_api];
    const brilhantes = [forma.foto_shiny, forma.foto_shiny_estatica, forma.foto_ani_shiny, forma.foto_api_shiny];
    return (shiny ? [...brilhantes, ...normais] : normais).filter(Boolean);
}

// Os PNGs (Showdown e PokéAPI) são 96x96 com o Pokémon no tamanho dele: o CSS aumenta a imagem
// inteira. Os GIFs vêm recortados rente ao Pokémon, no tamanho real em pixels (Bulbasaur 37px,
// Venusaur 86px): cada um ganha o tamanho que teria num quadro de 96, na mesma escala dos PNGs,
// então os pequenos continuam pequenos e os grandes, grandes.
const ESCALA_SPRITE = 150; // % do quadro ocupado por um canvas de 96px (acompanha o quiz.css)
const LIMITE_SPRITE = 175; // % do quadro: Lugia, Wailord e companhia não cobrem a seção inteira

function ajustarTamanho(imagem) {
    const animado = /\.gif(\?|$)/.test(imagem.currentSrc || imagem.src);
    imagem.classList.toggle("quiz-sprite-gif", animado);
    if (!animado || !imagem.naturalWidth) {
        imagem.style.removeProperty("width");
        imagem.style.removeProperty("height");
        imagem.style.removeProperty("inset");
        return;
    }
    // A pasta "ani" (jogos 3D) desenha um pouco maior que a gen5ani
    const fator = /\/sprites\/ani(-shiny)?\//.test(imagem.src) ? 0.85 : 1;
    let largura = imagem.naturalWidth * fator / 96 * ESCALA_SPRITE;
    let altura = imagem.naturalHeight * fator / 96 * ESCALA_SPRITE;
    const maior = Math.max(largura, altura);
    if (maior > LIMITE_SPRITE) {
        largura *= LIMITE_SPRITE / maior;
        altura *= LIMITE_SPRITE / maior;
    }
    imagem.style.width = `${largura}%`;
    imagem.style.height = `${altura}%`;
    imagem.style.inset = `${50 - altura / 2}% auto auto ${50 - largura / 2}%`;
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
    imagem.addEventListener("load", () => {
        clearTimeout(imagem.vigia);
        ajustarTamanho(imagem);
    });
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
    // O "pulo" de entrada só nos quadros da tela: ao desistir são centenas de uma vez
    const animar = estaVisivel(elemento);
    quadro.formas.forEach((forma, posicao) => {
        const imagem = criarImagem(forma, quadro);
        imagem.hidden = posicao !== 0;
        if (!animar) imagem.classList.add("sem-entrada");
        elemento.appendChild(imagem);
    });
    elemento.classList.add(classe);
    elemento.classList.toggle("e-shiny", shinyTodos);
    elemento.classList.toggle("varias-formas", quadro.formas.length > 1);
    if (quadro.formas.length > 1) elemento.dataset.formas = quadro.formas.length;
    mostrarForma(indice, 0);
}

function mostrarForma(indice, posicao, trocando = false) {
    const quadro = quadros[indice];
    const elemento = elementos[indice];
    const forma = quadro.formas[posicao];
    [...elemento.children].forEach((filho, i) => {
        // Na troca automática, a forma nova aparece sem o "pulo" de entrada (centenas ao mesmo tempo)
        if (trocando) filho.classList.add("sem-entrada");
        filho.hidden = i !== posicao;
    });
    elemento.title = `${formatarNumero(quadro.numero_pokedex)} · ${forma.nome}`;
    elemento.setAttribute("aria-label", forma.nome);
}

// Alterna as formas de todos os quadros revelados ao mesmo tempo, sempre (sem botão)
setInterval(() => {
    if (document.hidden) return; // aba em segundo plano: nada a mostrar
    passoFormas++;
    for (const elemento of quadrosNaTela()) {
        const indice = elemento.indiceQuadro;
        if (elementos[indice] !== elemento) continue; // quadro de um desafio anterior
        const total = quadros[indice].formas.length;
        if (total > 1 && elemento.classList.contains("varias-formas") && elemento.children.length === total) {
            mostrarForma(indice, passoFormas % total, true);
        }
    }
}, INTERVALO_FORMAS);

// ---------- Partida ----------
// Só mexe na tela quando o texto muda (uma vez por segundo, não quatro)
function atualizarRelogio() {
    const texto = formatarTempo(Date.now() - inicio);
    if (textoTempo.textContent !== texto) textoTempo.textContent = texto;
}

function iniciarRelogio() {
    if (inicio !== null) return;
    inicio = Date.now();
    relogio = setInterval(atualizarRelogio, 250);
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

    // Modo por tipo: só vale Pokémon do tipo atual. O nome não é revelado.
    if (porTipo && !novos.some((indice) => quadros[indice].secao === tipoAtual)) {
        avisoTipo = true;
        mostrarStatus(`Esse Pokémon não é do tipo ${tipoAtual}.`, "erro");
        return;
    }

    for (const indice of novos) revelarAcerto(indice);

    sufixoPendente = /^\s*mega\s/i.test(campoResposta.value);
    campoResposta.value = "";
    atualizarPlacar();

    // Nome de cada quadro revelado e a seção onde apareceu (no modo por tipo, o nome uma vez só)
    const nomes = porTipo ? [quadros[novos[0]].formas[0].nome] : novos.map((indice) => {
        const quadro = quadros[indice];
        return novos.length > 1 ? `${quadro.formas[0].nome} (${quadro.secao})` : quadro.formas[0].nome;
    });
    mostrarStatus(`${nomes.join(", ")}!`, "acerto");

    if (acertados.size === quadros.length) {
        terminar(true);
        return;
    }
    if (porTipo) avancarSeTipoCompleto();
    salvarSessao();
}

function revelarAcerto(indice) {
    acertados.add(indice);
    especiesAcertadas.add(quadros[indice].chave);
    mostrarQuadro(indice, "acertou");
    const secao = contadoresSecao.get(quadros[indice].secao);
    secao.acertos++;
    atualizarSecao(secao);
}

// ---------- Modo por tipo ----------
function restantesDoTipo(tipo) {
    const secao = contadoresSecao.get(tipo);
    return secao ? secao.total - secao.acertos : 0;
}

function iniciarFilaTipos() {
    filaTipos = ORDEM_TIPOS.filter((tipo) => restantesDoTipo(tipo) > 0);
    tipoAtual = filaTipos[0] ?? null;
}

// Tipo terminado (também quando os últimos foram nomeados por outro tipo): vai para o próximo
function avancarSeTipoCompleto() {
    filaTipos = filaTipos.filter((tipo) => restantesDoTipo(tipo) > 0);
    if (filaTipos[0] === tipoAtual) return;
    const anterior = tipoAtual;
    tipoAtual = filaTipos[0];
    mostrarSecoesDoTipo();
    atualizarPainelTipo();
    mostrarStatus(`Tipo ${anterior} completo! Agora: ${tipoAtual}.`, "acerto");
}

function pularTipo() {
    if (!porTipo || terminado || filaTipos.length < 2) return;
    filaTipos.push(filaTipos.shift());
    tipoAtual = filaTipos[0];
    mostrarSecoesDoTipo();
    atualizarPainelTipo();
    mostrarStatus(`Tipo pulado: ele volta no fim da fila. Agora: ${tipoAtual}.`);
    salvarSessao();
}

// Só a seção do tipo atual aparece; no fim da partida, todas
function mostrarSecoesDoTipo() {
    for (const [nome, secao] of contadoresSecao) {
        secao.elemento.hidden = porTipo && !terminado && nome !== tipoAtual;
    }
    areaSecoes.classList.toggle("uma-secao", contadoresSecao.size === 1 || (porTipo && !terminado));
}

function corDoTipo(tipo) {
    return CORES_FILTRO[normalizar(tipo)] || "#8a8a96";
}

function atualizarPainelTipo() {
    painelTipo.hidden = !porTipo || terminado || !tipoAtual;
    if (painelTipo.hidden) return;
    const secao = contadoresSecao.get(tipoAtual);
    painelTipo.style.setProperty("--cor", corDoTipo(tipoAtual));
    textoTipoNome.textContent = tipoAtual;
    textoTipoRestam.textContent = restantesDoTipo(tipoAtual);
    textoTipoTotal.textContent = secao ? secao.total : 0;
    textoTipoGeral.textContent = especiesAcertadas.size;
    textoTipoGeralTotal.textContent = totalEspecies;
    // Fila: o atual, os que faltam (na ordem) e, por último, os já completos
    const completos = ORDEM_TIPOS.filter((tipo) => contadoresSecao.has(tipo) && !filaTipos.includes(tipo));
    listaFilaTipos.innerHTML = [...filaTipos, ...completos].map((tipo) => {
        const estado = tipo === tipoAtual ? "atual" : filaTipos.includes(tipo) ? "pendente" : "completo";
        return `<li class="${estado}" style="--cor: ${corDoTipo(tipo)}" title="${tipo}: ${restantesDoTipo(tipo)} restantes">${tipo}</li>`;
    }).join("");
    botaoPularTipo.disabled = filaTipos.length < 2;
}

// Tela final: acertos por tipo (quadros que a pessoa nomeou, sem contar os revelados ao desistir)
function mostrarResumoTipos() {
    const linhas = ORDEM_TIPOS.filter((tipo) => contadoresSecao.has(tipo)).map((tipo) => {
        const { acertos, total } = contadoresSecao.get(tipo);
        const porcentagem = total ? Math.round((acertos / total) * 100) : 0;
        return `
            <li style="--cor: ${corDoTipo(tipo)}" class="${acertos === total ? "completo" : ""}">
                <span class="quiz-resumo-tipo">${tipo}</span>
                <span class="quiz-resumo-numeros"><b>${acertos}</b> / ${total}</span>
                <span class="quiz-resumo-trilho" aria-hidden="true"><i style="width: ${porcentagem}%"></i></span>
            </li>`;
    }).join("");
    resumoTipos.innerHTML = `
        <h2 class="quiz-resumo-titulo">Acertos por tipo</h2>
        <p class="quiz-resumo-geral"><b>${especiesAcertadas.size}</b> de ${totalEspecies} Pokémon nomeados</p>
        <ul class="quiz-resumo-lista">${linhas}</ul>`;
    resumoTipos.hidden = false;
}

// ---------- Sessão do navegador (sessionStorage) ----------
// Guarda se o modo por tipo está ligado e a partida em andamento, para retomar ao recarregar
// a página na mesma aba. Nada disso é enviado ao servidor.
function salvarSessao() {
    try {
        const estado = { ligado: porTipo, modo, valor };
        if (porTipo && !terminado && especiesAcertadas.size) {
            estado.chaves = [...especiesAcertadas];
            estado.fila = filaTipos;
            estado.tempo = inicio === null ? 0 : Date.now() - inicio;
        }
        sessionStorage.setItem(CHAVE_SESSAO, JSON.stringify(estado));
    } catch {
        // Sem sessionStorage (modo privado restrito): o quiz funciona, só não retoma
    }
}

function lerSessao() {
    try {
        return JSON.parse(sessionStorage.getItem(CHAVE_SESSAO)) || null;
    } catch {
        return null;
    }
}

function retomarPartidaSalva() {
    const salva = partidaSalva;
    if (!salva || !Array.isArray(salva.chaves) || salva.modo !== modo || salva.valor !== valor) return;
    for (const chave of salva.chaves) {
        for (const indice of porChave.get(chave) || []) {
            if (!acertados.has(indice)) revelarAcerto(indice);
        }
    }
    const pendentes = ORDEM_TIPOS.filter((tipo) => restantesDoTipo(tipo) > 0);
    const fila = (salva.fila || []).filter((tipo) => pendentes.includes(tipo));
    filaTipos = [...fila, ...pendentes.filter((tipo) => !fila.includes(tipo))];
    tipoAtual = filaTipos[0] ?? null;
    if (especiesAcertadas.size) {
        inicio = Date.now() - (Number(salva.tempo) || 0);
        textoTempo.textContent = formatarTempo(Date.now() - inicio);
        relogio = setInterval(atualizarRelogio, 250);
    }
}

function terminar(venceu) {
    terminado = true;
    pararRelogio();
    const tempo = inicio === null ? "00:00" : formatarTempo(Date.now() - inicio);
    textoTempo.textContent = tempo;
    campoResposta.disabled = true;
    botaoDesistir.disabled = true;
    salvarSessao();           // a partida acabou: não há o que retomar

    const nomeados = porTipo ? especiesAcertadas.size : acertados.size;
    const total = porTipo ? totalEspecies : quadros.length;
    if (porTipo) {
        mostrarSecoesDoTipo();
        atualizarPainelTipo();
        mostrarResumoTipos();
    }

    if (venceu) {
        mostrarStatus(`Parabéns! Você nomeou todos os ${total} Pokémon em ${tempo}.`, "vitoria");
        return;
    }

    // Revela os que faltaram, em lotes (os da tela primeiro)
    const faltaram = quadros.map((_, indice) => indice).filter((indice) => !acertados.has(indice));
    emLotes(faltaram, (indice) => mostrarQuadro(indice, "faltou"));
    mostrarStatus(`Você nomeou ${nomeados} de ${total} Pokémon em ${tempo}. ` +
                  "Os que faltaram aparecem em destaque.", "erro");
}

// ---------- "Shiny: todos" e modo silhueta ----------
const botaoShinyTodos = document.getElementById("quiz-shiny-todos");
const botaoSilhueta = document.getElementById("quiz-silhueta");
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
    const revelados = [];
    elementos.forEach((elemento, indice) => {
        if (revelado(elemento)) revelados.push(indice);
    });
    emLotes(revelados, (indice) => {
        const elemento = elementos[indice];
        trocarShinyQuadro(elemento, estaVisivel(elemento) && quadroNaTela(elemento));
    });
}

// "Silhuetas": liga e todos os quadros ainda não nomeados viram sombra; desliga e voltam às Pokébolas
function alternarModoSilhueta() {
    modoSilhueta = !modoSilhueta;
    marcarChave(botaoSilhueta, modoSilhueta);
    botaoSilhueta.title = modoSilhueta ? "Voltar às Pokébolas" : "Mostrar a sombra de todos os Pokémon ainda não nomeados";
    const ocultos = [];
    elementos.forEach((elemento, indice) => {
        if (!revelado(elemento)) ocultos.push(indice);
    });
    emLotes(ocultos, (indice) => {
        if (!revelado(elementos[indice])) desenharOculto(indice);
    }, 120);
}

// ---------- Botão ",": uma silhueta aleatória a cada vírgula ----------
const botaoVirgula = document.getElementById("quiz-virgula");

function alternarModoVirgula() {
    modoVirgula = !modoVirgula;
    marcarChave(botaoVirgula, modoVirgula);
    if (!modoVirgula) {
        // Desligou: as sombras sorteadas voltam a ser Pokébola (a não ser com "Silhuetas" ligado)
        const sorteadas = [...silhuetasVirgula];
        silhuetasVirgula = new Set();
        for (const indice of sorteadas) {
            if (elementos[indice] && !revelado(elementos[indice])) desenharOculto(indice);
        }
        mostrarStatus("Vírgula desligada.");
    } else {
        mostrarStatus('Aperte "," para ver a sombra de um Pokémon ao acaso.');
    }
    campoResposta.focus();
}

// Sorteia entre os quadros ainda ocultos e visíveis na tela (no modo por tipo, só os do tipo atual)
function revelarSilhuetaAleatoria() {
    if (terminado || !elementos.length) return;
    const candidatos = [];
    elementos.forEach((elemento, indice) => {
        if (revelado(elemento) || silhuetasVirgula.has(indice)) return;
        if (porTipo && quadros[indice].secao !== tipoAtual) return;
        if (!elemento.getClientRects().length) return; // seção escondida
        candidatos.push(indice);
    });
    if (!candidatos.length) {
        mostrarStatus("Todas as sombras já estão à mostra.");
        return;
    }
    const indice = candidatos[Math.floor(Math.random() * candidatos.length)];
    silhuetasVirgula.add(indice);
    iniciarRelogio();
    const elemento = elementos[indice];
    desenharOculto(indice);
    elemento.classList.remove("silhueta-surgindo");
    void elemento.offsetWidth; // reinicia o destaque
    elemento.classList.add("silhueta-surgindo");
    elemento.addEventListener("animationend", () => elemento.classList.remove("silhueta-surgindo"), { once: true });
    if (!quadroNaTela(elemento)) {
        elemento.scrollIntoView({ block: "center", behavior: reduzirMovimento() ? "auto" : "smooth" });
    }
    mostrarStatus(`Sombra nova em ${quadros[indice].secao}.`);
}

botaoVirgula.addEventListener("click", alternarModoVirgula);

// Com o botão ligado, "," em qualquer lugar (até no campo de resposta: nenhum nome tem vírgula)
document.addEventListener("keydown", (evento) => {
    if (evento.key !== "," || !modoVirgula) return;
    if (evento.ctrlKey || evento.metaKey || evento.altKey) return;
    const alvo = evento.target;
    if (alvo instanceof Element && alvo !== campoResposta
        && alvo.closest("input, textarea, select, [contenteditable]:not([contenteditable='false'])")) return;
    evento.preventDefault();
    if (!evento.repeat) revelarSilhuetaAleatoria();
});

// ---------- "Ajudar a escrever" ----------
// Corrige a grafia do que está no campo: troca pelo nome mais parecido (distância de
// Levenshtein) entre os Pokémon deste desafio. O quiz confere a resposta na hora, como sempre.
const botaoAjudar = document.getElementById("quiz-ajudar");

function distanciaLevenshtein(a, b) {
    if (a === b) return 0;
    if (!a.length) return b.length;
    if (!b.length) return a.length;
    let anterior = Array.from({ length: b.length + 1 }, (_, j) => j);
    for (let i = 1; i <= a.length; i++) {
        const atual = [i];
        for (let j = 1; j <= b.length; j++) {
            const troca = a[i - 1] === b[j - 1] ? 0 : 1;
            atual[j] = Math.min(anterior[j] + 1, atual[j - 1] + 1, anterior[j - 1] + troca);
        }
        anterior = atual;
    }
    return anterior[b.length];
}

function chaveEscrita(texto) {
    return normalizar(texto).replace(/[^a-z0-9]/g, "");
}

function ajudarAEscrever() {
    const texto = campoResposta.value.trim();
    campoResposta.focus({ preventScroll: true });
    if (campoResposta.disabled) return;
    if (chaveEscrita(texto).length < 3) {
        mostrarStatus("Escreva pelo menos 3 letras do nome no campo e clique em \"Ajudar a escrever\".");
        return;
    }
    const alvo = chaveEscrita(texto);
    let melhor = null;
    const vistos = new Set();
    for (const quadro of quadros) {
        for (const forma of quadro.formas) {
            const chave = chaveEscrita(forma.nome);
            if (vistos.has(chave)) continue;
            vistos.add(chave);
            const distancia = distanciaLevenshtein(alvo, chave);
            if (!melhor || distancia < melhor.distancia) melhor = { nome: forma.nome, distancia };
        }
    }
    if (!melhor) return;
    if (melhor.distancia === 0) {
        mostrarStatus(`"${texto}" já está escrito certo.`);
        return;
    }
    campoResposta.value = melhor.nome;
    campoResposta.dispatchEvent(new Event("input"));
    // Se o nome corrigido não revelou nada (já nomeado), avisa qual foi a correção
    if (campoResposta.value && !avisoTipo) mostrarStatus(`Correção: "${texto}" → ${melhor.nome}.`);
}

botaoAjudar.addEventListener("click", ajudarAEscrever);

botaoShinyTodos.addEventListener("click", alternarShinyTodos);
botaoSilhueta.addEventListener("click", alternarModoSilhueta);

// Modo por tipo (liga e desliga sem buscar o desafio de novo)
const botaoPorTipo = document.getElementById("quiz-por-tipo");
const painelTipo = document.getElementById("quiz-painel-tipo");
const textoTipoNome = document.getElementById("quiz-tipo-nome");
const textoTipoRestam = document.getElementById("quiz-tipo-restam");
const textoTipoTotal = document.getElementById("quiz-tipo-total");
const textoTipoGeral = document.getElementById("quiz-tipo-geral");
const textoTipoGeralTotal = document.getElementById("quiz-tipo-geral-total");
const listaFilaTipos = document.getElementById("quiz-tipo-fila");
const botaoPularTipo = document.getElementById("quiz-pular-tipo");
const resumoTipos = document.getElementById("quiz-resumo-tipos");

botaoPorTipo.addEventListener("click", () => {
    if (partidaEmAndamento() && !confirm("Trocar o modo? O progresso desta partida será perdido.")) return;
    porTipo = !porTipo;
    marcarChave(botaoPorTipo, porTipo);
    partidaSalva = null;
    if (carregando) {
        salvarSessao(); // o desafio que está chegando já monta no modo escolhido
        return;
    }
    prepararPartida();
});
botaoPularTipo.addEventListener("click", pularTipo);

// ---------- Eventos ----------
campoResposta.addEventListener("input", () => {
    if (avisoTipo) {
        // O aviso de tipo vale para o nome digitado; mudou o texto, volta a mostrar o tipo atual
        avisoTipo = false;
        mostrarStatus(`Tipo atual: ${tipoAtual}.`);
    }
    if (sufixoPendente && /^\s*[xyz]?\s*$/i.test(campoResposta.value)) {
        // Só o espaço e o X/Y/Z da Mega já revelada: limpa sem contar como resposta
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
    partidaSalva = null;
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
// Volta ao modo por tipo (e à partida dele) se esta aba já estava jogando assim
const sessaoAnterior = lerSessao();
if (sessaoAnterior?.ligado) {
    porTipo = true;
    marcarChave(botaoPorTipo, true);
    if (Array.isArray(sessaoAnterior.chaves) && typeof sessaoAnterior.modo === "string") {
        modo = sessaoAnterior.modo;
        valor = typeof sessaoAnterior.valor === "string" ? sessaoAnterior.valor : "";
        partidaSalva = sessaoAnterior;
    }
}
atualizarBotoesModo();
carregarDesafio();
