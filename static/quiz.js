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

// Megas: etiqueta com a região de origem e filtro no topo da lista
const ORDEM_ORIGENS = ["Kalos", "Hoenn", "Lumiose", "Hyperspace"];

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

// ---------- Tela ----------
function montarTela() {
    porChave = new Map();
    acertados = new Set();
    especiesAcertadas = new Set();
    avisoTipo = false;
    filaTipos = [];
    tipoAtual = null;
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
            if (porTipo) {
                secao.classList.add("quiz-secao-tipo");
                secao.style.setProperty("--cor", CORES_FILTRO[normalizar(quadro.secao)]);
            }
            if (quadro.formas[0].categoria === "mega") secao.classList.add("quiz-secao-megas");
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
        // Mega: região de origem como etiqueta (desenhada pelo CSS a partir do data-origem)
        if (quadro.formas[0].origem) elemento.dataset.origem = quadro.formas[0].origem;
        listas.get(quadro.secao).appendChild(elemento);
        elementos.push(elemento);
        desenharOculto(indice);
    });

    for (const secao of contadoresSecao.values()) atualizarSecao(secao);
    for (const [nome, secao] of contadoresSecao) adicionarFiltroOrigem(nome, secao.elemento);
    // Uma seção só (ex.: Gen 1) ou um tipo por vez: ocupa a largura toda
    areaSecoes.classList.toggle("uma-secao", listas.size === 1 || porTipo);
    totalEspecies = new Set(quadros.map((quadro) => quadro.chave)).size;
    resumoTipos.hidden = true;
    resumoTipos.innerHTML = "";
    atualizarPlacar();
}

// ---------- Megas: filtro pela região de origem ----------
// Começa em "Todas"; só esconde quadros da própria lista de Megas (o resto da tela não muda)
function adicionarFiltroOrigem(nome, secao) {
    const megas = quadros.filter((quadro) => quadro.secao === nome && quadro.formas[0].origem);
    const origens = ORDEM_ORIGENS.filter((origem) => megas.some((q) => q.formas[0].origem === origem));
    if (origens.length < 2) return;

    const filtro = document.createElement("div");
    filtro.className = "quiz-filtro-origem";
    filtro.setAttribute("role", "group");
    filtro.setAttribute("aria-label", "Filtrar as Megas pela região de origem");
    const contar = (origem) => megas.filter((q) => !origem || q.formas[0].origem === origem).length;
    filtro.innerHTML = ["", ...origens].map((origem) => `
        <button type="button" class="quiz-chip-origem" data-origem="${origem}" aria-pressed="${!origem}">
            ${origem || "Todas"} <small>${contar(origem)}</small>
        </button>`).join("");
    filtro.addEventListener("click", (evento) => {
        const chip = evento.target.closest(".quiz-chip-origem");
        if (!chip) return;
        for (const botao of filtro.children) botao.setAttribute("aria-pressed", String(botao === chip));
        const origem = chip.dataset.origem;
        for (const item of secao.querySelectorAll(".quiz-quadro")) {
            item.classList.toggle("fora-do-filtro", Boolean(origem) && item.dataset.origem !== origem);
        }
    });
    secao.querySelector(".quiz-secao-titulo").after(filtro);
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
        // Fontes, em ordem: 1) Pokémon 1 a 151: o sprite cinza de Red/Blue (front_gray do JSON
        // da PokéAPI), mostrado como está; 2) o sprite estático com brightness(0); 3) o GIF,
        // também escurecido. Sem nenhuma, volta ao "?".
        const fontes = [
            forma.silhueta && { url: forma.silhueta, cinza: true },
            forma.foto_estatica && { url: forma.foto_estatica },
            forma.foto && { url: forma.foto },
        ].filter(Boolean);
        let tentativa = 0;
        const usar = () => {
            sombra.classList.toggle("cinza", Boolean(fontes[tentativa].cinza));
            sombra.src = fontes[tentativa].url;
            vigiarCarregamento(sombra, desistir);
        };
        const desistir = () => {
            tentativa++;
            if (tentativa < fontes.length) {
                usar();
            } else {
                clearTimeout(sombra.vigia);
                if (sombra.isConnected) desenharInterrogacao(elemento, true);
            }
        };
        sombra.addEventListener("error", desistir);
        sombra.addEventListener("load", () => clearTimeout(sombra.vigia));
        if (!fontes.length) {
            desenharInterrogacao(elemento, true);
            return;
        }
        usar();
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

// No modo por tipo o placar conta espécies (um Pokémon de dois tipos tem dois quadros)
function atualizarPlacar() {
    const feitos = porTipo ? especiesAcertadas.size : acertados.size;
    const total = porTipo ? totalEspecies : quadros.length;
    textoAcertos.textContent = feitos;
    textoTotal.textContent = total;
    barraProgresso.style.width = `${total ? (feitos / total) * 100 : 0}%`;
    atualizarBarraSilhueta();
    atualizarPainelTipo();
}

function mostrarStatus(texto, tipo = "") {
    textoStatus.textContent = texto;
    textoStatus.className = "quiz-status" + (tipo ? " " + tipo : "");
}

// Sprites a tentar, em ordem. Primeiro o ícone pequeno do JSON da PokéAPI (PNG estático das
// gerações 7 e 8; nem toda forma tem); depois o estático do Showdown (gen5) e, por fim, o GIF.
// Com "Shiny: todos", tenta o shiny do Showdown antes (os ícones não têm versão shiny).
function urlsDaForma(forma, shiny = shinyTodos) {
    const normais = [forma.icone, forma.foto_estatica, forma.foto];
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
    atualizarBarraSilhueta();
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
        relogio = setInterval(() => (textoTempo.textContent = formatarTempo(Date.now() - inicio)), 250);
    }
}

function terminar(venceu) {
    terminado = true;
    pararRelogio();
    const tempo = inicio === null ? "00:00" : formatarTempo(Date.now() - inicio);
    textoTempo.textContent = tempo;
    campoResposta.disabled = true;
    botaoDesistir.disabled = true;
    atualizarBarraSilhueta(); // fim de jogo: não sobra quadro para revelar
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

    // Revela os que faltaram
    quadros.forEach((_, indice) => {
        if (!acertados.has(indice)) mostrarQuadro(indice, "faltou");
    });
    mostrarStatus(`Você nomeou ${nomeados} de ${total} Pokémon em ${tempo}. ` +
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
        .filter((indice) => !acertados.has(indice) && !silhuetas.has(indice))
        // Modo por tipo: só os quadros do tipo atual (os outros nem aparecem)
        .filter((indice) => !porTipo || quadros[indice].secao === tipoAtual);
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
botaoMostrarSilhuetas.addEventListener("click", mostrarTodasSilhuetas);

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
