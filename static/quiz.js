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
const botaoPausa = document.getElementById("quiz-pausa");
const caixaCampo = document.getElementById("quiz-campo");
const avisoCampo = document.getElementById("quiz-aviso-campo");

let modo = "completo";          // "Todos os Pokémon": espécies, formas, Megas e Gigantamax
let valor = "";
let quadros = [];               // quadros do desafio atual, na ordem das seções
let porChave = new Map();       // chave da espécie -> posições em "quadros"
let acertados = new Set();      // posições já reveladas
let elementos = [];             // <li> de cada quadro
let contadoresSecao = new Map(); // seção -> { elemento, contador, acertos, total }
let inicio = null;
let relogio = null;
let pausadoEm = null;           // momento da pausa (null = o tempo está correndo)
let chavesExistentes = null;    // chaves de todas as espécies (de /api/nomes), para o "Não faz parte desse quiz"
let buscandoNomes = null;
let terminado = false;
let consulta = 0;               // descarta respostas antigas ao trocar de desafio rápido
let sufixoPendente = false;     // "Mega Charizard" já acertou: descarta o " X" / " Y" digitado em seguida
let passoFormas = 0;
// Só visual (nada conta como acerto nem é salvo)
let shinyTodos = false;         // "Shiny: todos": sprites shiny nos quadros revelados
let modoSilhueta = false;       // "Silhuetas": todos os quadros ainda não nomeados mostram a sombra
let modoVirgula = false;        // botão ",": cada "," mostra a sombra de um quadro oculto ao acaso
let silhuetasVirgula = new Set(); // posições com a sombra mostrada pela "," (até desligar ou trocar de desafio)

// Modo por tipo: sorteia um tipo; a pessoa nomeia um Pokémon dele que ainda falta no desafio e
// outro tipo é sorteado. Vale qualquer quadro do desafio (o nome só revela os quadros do tipo
// pedido: com Gelo, "Vulpix" revela a de Alola e deixa a de Kanto para quando vier Fogo).
const ORDEM_TIPOS = [...botoesTipo].map((botao) => botao.dataset.valor); // ordem fixa (TIPOS_API)
const CHAVE_SESSAO = "pokequiz-modo-tipo"; // estado no sessionStorage: nada vai para o servidor
let porTipo = false;
let quadrosDesafio = [];        // quadros como vieram de /api/quiz
let tiposQuadro = [];           // tipos de cada quadro (Set), na ordem de "quadros"
let tipoAtual = null;           // tipo sorteado que a pessoa tem que nomear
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
    const chave = normalizar(botao.dataset.valor);
    botao.style.setProperty("--cor", CORES_FILTRO[chave]);
    // Ícone do tipo (mesmos PNGs da Pokédex, em static/img/tipos)
    botao.insertAdjacentHTML("afterbegin",
        `<img class="quiz-opcao-icone" src="/static/img/tipos/${chave}.png" alt="" aria-hidden="true">`);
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
    botaoPorTipo.hidden = modo === "tipo";
    aplicarTemaTipo();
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
    // Escolhendo um tipo lá em cima, o modo por tipo não faz sentido: desliga e some
    if (modo === "tipo" && porTipo) {
        porTipo = false;
        marcarChave(botaoPorTipo, false);
    }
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

// Monta a partida com os quadros já carregados. Também usada ao ligar e desligar o modo por
// tipo, sem buscar de novo.
function prepararPartida() {
    pararRelogio();
    carregarNomesExistentes();
    quadros = quadrosDesafio;
    montarTela();
    if (porTipo) {
        retomarPartidaSalva();
        if (!tipoAtual) sortearTipo();
    }
    partidaSalva = null;
    atualizarPlacar();
    salvarSessao();

    campoResposta.disabled = false;
    botaoDesistir.disabled = false;
    campoResposta.value = "";
    campoResposta.focus({ preventScroll: true });
    if (porTipo && acertados.size) mostrarStatus(`Partida retomada. ${pedidoDoTipo()}`);
    else if (porTipo) mostrarStatus(`${pedidoDoTipo()} O tempo começa na primeira letra.`);
    else mostrarStatus("Digite o nome de um Pokémon para começar. O tempo começa na primeira letra.");
}

// Tipos de um quadro: os de todas as formas que se alternam nele (Rotom vale para Água, Fogo...).
// Arceus e Silvally mudam de tipo: valem para todos.
function tiposDoQuadro(quadro) {
    if (quadro.formas.some((forma) => forma.todos_os_tipos)) return new Set(ORDEM_TIPOS);
    return new Set(quadro.formas.flatMap((forma) => [forma.tipo1, forma.tipo2]).filter(Boolean));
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
    document.querySelector(".quiz-chuva")?.remove();
    if (observadorSecoes) observadorSecoes.disconnect();
    secoesVisiveis.clear();
    porChave = new Map();
    acertados = new Set();
    silhuetasVirgula = new Set(); // desafio novo: as sombras sorteadas do anterior não valem
    avisoTipo = false;
    tipoAtual = null;
    tiposQuadro = quadros.map(tiposDoQuadro);
    elementos = [];
    contadoresSecao = new Map();
    inicio = null;
    pausadoEm = null;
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
    // Uma seção só (ex.: Gen 1): ocupa a largura toda
    areaSecoes.classList.toggle("uma-secao", listas.size === 1);
    organizarColunas();
    atualizarPlacar();
    atualizarBotaoPausa();
    conferirForaDoQuiz();
}

// ---------- Colunas ----------
// Cada coluna empilha as suas seções de cima para baixo, como em COLUNAS_SECOES (quiz.py):
// Kanto/Johto, Hoenn/Sinnoh, Unova/Kalos/Megas de Kalos e de ORAS, Alola/Galar/Gigantamax,
// Hisui/Paldea/Megas de Lumiose e Hyperspace. Seções fora do desenho vão numa coluna extra.
// Com uma seção só, a tela fica como antes (fluxo normal).
function organizarColunas() {
    areaSecoes.classList.remove("em-colunas");
    if (contadoresSecao.size < 2) return;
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

// O placar conta espécies, como na Pokédex (1025): formas regionais, Megas e Gigantamax têm
// quadro próprio, mas não são Pokémon novos. A espécie conta quando todos os quadros dela foram
// revelados (no modo por tipo, a Vulpix de Kanto e a de Alola podem sair em momentos diferentes).
function contarEspecies() {
    let feitas = 0;
    for (const indices of porChave.values()) {
        if (indices.every((indice) => acertados.has(indice))) feitas++;
    }
    return [feitas, porChave.size];
}

function atualizarPlacar() {
    const [feitos, total] = contarEspecies();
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
    imagem.decoding = "async"; // decodifica fora do quadro da rolagem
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
// Tempo de jogo: com a partida pausada, para no momento da pausa
function tempoDecorrido() {
    if (inicio === null) return 0;
    return (pausadoEm ?? Date.now()) - inicio;
}

function atualizarRelogio() {
    const texto = formatarTempo(tempoDecorrido());
    if (textoTempo.textContent !== texto) textoTempo.textContent = texto;
}

function iniciarRelogio() {
    if (inicio !== null) return;
    inicio = Date.now();
    relogio = setInterval(atualizarRelogio, 250);
    atualizarBotaoPausa();
}

function pararRelogio() {
    clearInterval(relogio);
    relogio = null;
}

// ---------- Pausa ----------
// Pausado: o tempo para, o campo fica bloqueado e a grade apagada até continuar.
function estaPausado() {
    return pausadoEm !== null;
}

function atualizarBotaoPausa() {
    const pausado = estaPausado();
    botaoPausa.disabled = terminado || inicio === null;
    botaoPausa.setAttribute("aria-pressed", String(pausado));
    const rotulo = pausado ? "Continuar" : "Pausar";
    botaoPausa.setAttribute("aria-label", rotulo);
    botaoPausa.title = rotulo;
    document.body.classList.toggle("quiz-pausado", pausado);
}

function alternarPausa() {
    if (terminado || inicio === null) return;
    if (!estaPausado()) {
        pausadoEm = Date.now();
        pararRelogio();
        atualizarRelogio();
        campoResposta.disabled = true;
        mostrarStatus("Partida pausada. Clique em ▶ para continuar.");
    } else {
        inicio += Date.now() - pausadoEm; // o tempo parado não conta
        pausadoEm = null;
        relogio = setInterval(atualizarRelogio, 250);
        campoResposta.disabled = false;
        campoResposta.focus({ preventScroll: true });
        mostrarStatus(porTipo ? `Partida retomada. ${pedidoDoTipo()}` : "Partida retomada.");
    }
    atualizarBotaoPausa();
    conferirForaDoQuiz();
    salvarSessao();
}

// ---------- "Não faz parte desse quiz" ----------
// A lista de todos os nomes (/api/nomes) é baixada uma vez. Se o que está escrito é um Pokémon
// que existe, mas não está neste desafio (Pikachu no de Fogo), o campo fica vermelho com o aviso.
function carregarNomesExistentes() {
    if (buscandoNomes) return;
    buscandoNomes = fetch("/api/nomes")
        .then((resposta) => (resposta.ok ? resposta.json() : Promise.reject()))
        .then((lista) => {
            chavesExistentes = new Set(lista.map((item) => chaveResposta(item.nome)).filter(Boolean));
            conferirForaDoQuiz();
        })
        .catch(() => {
            buscandoNomes = null; // tenta de novo na próxima partida
        });
}

function conferirForaDoQuiz() {
    const chave = campoResposta.disabled ? "" : chaveResposta(campoResposta.value);
    const fora = Boolean(chave && chavesExistentes && chavesExistentes.has(chave) && !porChave.has(chave));
    caixaCampo.classList.toggle("fora-do-quiz", fora);
    avisoCampo.hidden = !fora;
    if (fora) campoResposta.setAttribute("aria-invalid", "true");
    else campoResposta.removeAttribute("aria-invalid");
}

function conferirResposta() {
    if (terminado) return;
    const chave = chaveResposta(campoResposta.value);
    if (!chave) return;

    const indices = porChave.get(chave);
    if (!indices) return;

    let novos = indices.filter((indice) => !acertados.has(indice));
    // Já nomeado: o texto continua no campo (ex.: "Mew" já foi, a pessoa segue digitando "Mewtwo")
    if (novos.length === 0) return;

    // Modo por tipo: só vale Pokémon do tipo sorteado, e só os quadros desse tipo são revelados.
    // O nome não é revelado quando o tipo não bate.
    if (porTipo) {
        novos = novos.filter((indice) => tiposQuadro[indice].has(tipoAtual));
        if (novos.length === 0) {
            avisoTipo = true;
            mostrarStatus(`Esse Pokémon não é do tipo ${tipoAtual}.`, "erro");
            return;
        }
    }

    for (const indice of novos) revelarAcerto(indice);

    sufixoPendente = /^\s*mega\s/i.test(campoResposta.value);
    campoResposta.value = "";

    // Nome de cada quadro revelado e a seção onde apareceu
    const nomes = novos.map((indice) => {
        const quadro = quadros[indice];
        return novos.length > 1 ? `${quadro.formas[0].nome} (${quadro.secao})` : quadro.formas[0].nome;
    });

    if (acertados.size === quadros.length) {
        atualizarPlacar();
        terminar(true);
        return;
    }
    if (porTipo) sortearTipo();
    atualizarPlacar();
    mostrarStatus(porTipo ? `${nomes.join(", ")}! Agora, nomeie um Pokémon do tipo ${tipoAtual}.` : `${nomes.join(", ")}!`, "acerto");
    salvarSessao();
}

function revelarAcerto(indice) {
    acertados.add(indice);
    mostrarQuadro(indice, "acertou");
    const secao = contadoresSecao.get(quadros[indice].secao);
    secao.acertos++;
    atualizarSecao(secao);
}

// ---------- Modo por tipo ----------
function restantesDoTipo(tipo) {
    let restantes = 0;
    tiposQuadro.forEach((tipos, indice) => {
        if (tipos.has(tipo) && !acertados.has(indice)) restantes++;
    });
    return restantes;
}

// Sorteia um tipo que ainda tem Pokémon faltando; se houver outro, nunca repete o atual
function sortearTipo() {
    const possiveis = ORDEM_TIPOS.filter((tipo) => restantesDoTipo(tipo) > 0);
    const outros = possiveis.filter((tipo) => tipo !== tipoAtual);
    const opcoes = outros.length ? outros : possiveis;
    tipoAtual = opcoes.length ? opcoes[Math.floor(Math.random() * opcoes.length)] : null;
    avisoTipo = false;
    atualizarPainelTipo();
}

function pedidoDoTipo() {
    return tipoAtual ? `Nomeie um Pokémon do tipo ${tipoAtual}.` : "";
}

function pularTipo() {
    if (!porTipo || terminado || estaPausado()) return;
    sortearTipo();
    mostrarStatus(`Tipo trocado. ${pedidoDoTipo()}`);
    salvarSessao();
    campoResposta.focus({ preventScroll: true });
}

function corDoTipo(tipo) {
    return CORES_FILTRO[normalizar(tipo)] || "#8a8a96";
}

// Fundo da página no tema do tipo: no modo por tipo, o sorteado; senão, o escolhido em
// "Por tipo". Cor clara do tipo e o desenho do ícone em marca d'água.
function aplicarTemaTipo() {
    const tipo = porTipo && !terminado && tipoAtual ? tipoAtual : (modo === "tipo" && valor ? valor : null);
    document.body.classList.toggle("quiz-tema-tipo", Boolean(tipo));
    if (!tipo) return;
    document.body.style.setProperty("--tema", corDoTipo(tipo));
    document.body.style.setProperty("--tema-glifo", `url("/static/img/tipos/glifo/${normalizar(tipo)}.png")`);
}

function atualizarPainelTipo() {
    aplicarTemaTipo();
    painelTipo.hidden = !porTipo || terminado || !tipoAtual;
    if (painelTipo.hidden) return;
    painelTipo.style.setProperty("--cor", corDoTipo(tipoAtual));
    textoTipoRestam.textContent = restantesDoTipo(tipoAtual);
    botaoPularTipo.disabled = ORDEM_TIPOS.filter((tipo) => restantesDoTipo(tipo) > 0).length < 2;
    if (textoTipoNome.textContent === tipoAtual) return;
    // Tipo novo: troca nome e ícone e repete a animação de entrada
    textoTipoNome.textContent = tipoAtual;
    iconeTipoAtual.src = `/static/img/tipos/${normalizar(tipoAtual)}.png`;
    painelTipo.classList.remove("trocou");
    void painelTipo.offsetWidth;
    painelTipo.classList.add("trocou");
}

// ---------- Sessão do navegador (sessionStorage) ----------
// Guarda se o modo por tipo está ligado e a partida em andamento, para retomar ao recarregar
// a página na mesma aba. Nada disso é enviado ao servidor.
function salvarSessao() {
    try {
        const estado = { ligado: porTipo, modo, valor };
        if (porTipo && !terminado && acertados.size) {
            estado.indices = [...acertados];
            estado.tipo = tipoAtual;
            estado.tempo = tempoDecorrido();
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
    if (!salva || !Array.isArray(salva.indices) || salva.modo !== modo || salva.valor !== valor) return;
    for (const indice of salva.indices) {
        if (Number.isInteger(indice) && indice >= 0 && indice < quadros.length && !acertados.has(indice)) {
            revelarAcerto(indice);
        }
    }
    if (ORDEM_TIPOS.includes(salva.tipo) && restantesDoTipo(salva.tipo) > 0) tipoAtual = salva.tipo;
    if (acertados.size) {
        inicio = Date.now() - (Number(salva.tempo) || 0);
        textoTempo.textContent = formatarTempo(Date.now() - inicio);
        relogio = setInterval(atualizarRelogio, 250);
    }
    atualizarBotaoPausa();
}

function terminar(venceu) {
    terminado = true;
    pararRelogio();
    const tempo = formatarTempo(tempoDecorrido());
    pausadoEm = null;
    textoTempo.textContent = tempo;
    campoResposta.disabled = true;
    botaoDesistir.disabled = true;
    atualizarBotaoPausa();
    conferirForaDoQuiz();
    salvarSessao();           // a partida acabou: não há o que retomar

    const [nomeados, total] = contarEspecies();
    atualizarPainelTipo();

    if (venceu) {
        mostrarStatus(`Parabéns! Você nomeou todos os ${total} Pokémon em ${tempo}.`, "vitoria");
        chuvaDePokemon(total, tempo);
        return;
    }

    // Revela os que faltaram, em lotes (os da tela primeiro)
    const faltaram = quadros.map((_, indice) => indice).filter((indice) => !acertados.has(indice));
    emLotes(faltaram, (indice) => mostrarQuadro(indice, "faltou"));
    mostrarStatus(`Você nomeou ${nomeados} de ${total} Pokémon em ${tempo}. ` +
                  "Os que faltaram aparecem em destaque.", "erro");
}

// ---------- Comemoração: os Pokémon do desafio caem pela tela ----------
// Só sprites parados (PNG pixelado) e só transform/opacity na animação, para não pesar.
// Desafios grandes (Todos: mais de mil) sorteiam uma parte. Teste no console: chuvaDePokemon()
const MAXIMO_CHUVA = 140;

function embaralhar(lista) {
    for (let i = lista.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [lista[i], lista[j]] = [lista[j], lista[i]];
    }
    return lista;
}

// Pokébola em pixel art (12x12): K contorno, R vermelho, W branco, H brilho
const POKEBOLA_PIXEL = [
    "....KKKK....",
    "..KKRRRRKK..",
    ".KRHHRRRRRK.",
    ".KRHRRRRRRK.",
    "KRRRRKKRRRRK",
    "KKKKKWWKKKKK",
    "KKKKKWWKKKKK",
    "KWWWWKKWWWWK",
    ".KWWWWWWWWK.",
    ".KWWWWWWWWK.",
    "..KKWWWWKK..",
    "....KKKK....",
];
const CORES_PIXEL = { K: "#181818", R: "#e83018", W: "#f8f8f8", H: "#f8a088" };

function pokebolaPixel() {
    let quadrados = "";
    POKEBOLA_PIXEL.forEach((linha, y) => {
        [...linha].forEach((letra, x) => {
            if (CORES_PIXEL[letra]) quadrados += `<rect x="${x}" y="${y}" width="1" height="1" fill="${CORES_PIXEL[letra]}"/>`;
        });
    });
    return `<svg class="quiz-chuva-bola" viewBox="0 0 12 12" shape-rendering="crispEdges" aria-hidden="true">${quadrados}</svg>`;
}

// Escreve o texto letra por letra, como nas caixas de diálogo dos jogos
function datilografar(elemento, texto, aoTerminar) {
    if (reduzirMovimento()) {
        elemento.textContent = texto;
        aoTerminar();
        return;
    }
    let posicao = 0;
    const passo = setInterval(() => {
        if (!elemento.isConnected) return clearInterval(passo);
        elemento.textContent = texto.slice(0, ++posicao);
        if (posicao >= texto.length) {
            clearInterval(passo);
            aoTerminar();
        }
    }, 40);
}

function chuvaDePokemon(total = contarEspecies()[1], tempo = textoTempo.textContent) {
    document.querySelector(".quiz-chuva")?.remove();
    const camada = document.createElement("div");
    camada.className = "quiz-chuva";
    camada.setAttribute("aria-hidden", "true");

    // Caixa de diálogo dos jogos: borda dupla, texto letra por letra e a setinha piscando
    const faixa = document.createElement("div");
    faixa.className = "quiz-chuva-faixa";
    faixa.innerHTML = `
        ${pokebolaPixel()}
        <p class="quiz-chuva-linha1"></p>
        <p class="quiz-chuva-linha2"></p>
        <span class="quiz-chuva-seta" hidden>▼</span>`;
    camada.appendChild(faixa);
    const linha1 = faixa.querySelector(".quiz-chuva-linha1");
    const linha2 = faixa.querySelector(".quiz-chuva-linha2");
    const seta = faixa.querySelector(".quiz-chuva-seta");
    // Espera a caixa abrir para começar a escrever
    setTimeout(() => {
        datilografar(linha1, "QUIZ COMPLETO!", () => {
            datilografar(linha2, `${total} POKéMON em ${tempo}.`, () => { seta.hidden = false; });
        });
    }, reduzirMovimento() ? 0 : 450);

    if (!reduzirMovimento()) {
        // Uma forma ao acaso de cada quadro, com o sprite parado; Megas novas usam o da PokéAPI
        const formas = embaralhar(quadros.map((quadro) => quadro.formas[Math.floor(Math.random() * quadro.formas.length)]))
            .slice(0, MAXIMO_CHUVA);
        const duracaoTotal = Math.min(9, 2.5 + formas.length / 16); // s em que vão surgindo
        formas.forEach((forma) => {
            const fontes = [forma.foto_estatica, forma.foto_api, forma.foto].filter(Boolean);
            if (!fontes.length) return;
            const imagem = document.createElement("img");
            imagem.className = "quiz-chuva-sprite";
            imagem.alt = "";
            imagem.decoding = "async";
            let tentativa = 0;
            imagem.addEventListener("error", () => {
                if (++tentativa < fontes.length) imagem.src = fontes[tentativa];
                else imagem.remove();
            });
            imagem.src = fontes[0];
            const tamanho = 96 * (1 + Math.floor(Math.random() * 2)); // 96 ou 192 px: pixels inteiros
            imagem.style.setProperty("--x", `${Math.random() * 100}vw`);
            imagem.style.setProperty("--tamanho", `${tamanho}px`);
            imagem.style.setProperty("--deriva", `${(Math.random() - 0.5) * 30}vw`);
            imagem.style.setProperty("--giro", `${Math.round((Math.random() - 0.5) * 4) * 90}deg`); // só de 90 em 90
            imagem.style.setProperty("--atraso", `${Math.random() * duracaoTotal}s`);
            imagem.style.setProperty("--duracao", `${1.2 + Math.random() * 1.1}s`); // queda rápida
            camada.appendChild(imagem);
        });
    }

    document.body.appendChild(camada);
    // Some sozinha depois que o último cai (ou com um clique)
    const fim = setTimeout(() => camada.remove(), reduzirMovimento() ? 3500 : 13000);
    camada.addEventListener("click", () => {
        clearTimeout(fim);
        camada.remove();
    });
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
    if (terminado || estaPausado() || !elementos.length) return;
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
const iconeTipoAtual = document.getElementById("quiz-tipo-icone");
const textoTipoRestam = document.getElementById("quiz-tipo-restam");
const botaoPularTipo = document.getElementById("quiz-pular-tipo");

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
        mostrarStatus(pedidoDoTipo());
    }
    if (sufixoPendente && /^\s*[xyz]?\s*$/i.test(campoResposta.value)) {
        // Só o espaço e o X/Y/Z da Mega já revelada: limpa sem contar como resposta
        if (campoResposta.value.trim()) sufixoPendente = false;
        campoResposta.value = "";
        conferirForaDoQuiz();
        return;
    }
    sufixoPendente = false;
    if (campoResposta.value.trim()) iniciarRelogio();
    conferirResposta();
    conferirForaDoQuiz();
});

campoResposta.addEventListener("keydown", (evento) => {
    if (evento.key === "Escape") {
        campoResposta.value = "";
        conferirForaDoQuiz();
    }
});

botaoPausa.addEventListener("click", alternarPausa);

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
if (sessaoAnterior?.ligado && sessaoAnterior.modo !== "tipo") {
    porTipo = true;
    marcarChave(botaoPorTipo, true);
    if (Array.isArray(sessaoAnterior.indices) && typeof sessaoAnterior.modo === "string") {
        modo = sessaoAnterior.modo;
        valor = typeof sessaoAnterior.valor === "string" ? sessaoAnterior.valor : "";
        partidaSalva = sessaoAnterior;
    }
}
atualizarBotoesModo();
carregarDesafio();
