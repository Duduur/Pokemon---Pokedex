// ---------- Dados fixos usados nos filtros e no cadastro ----------
const SOMENTE_LEITURA = document.body.dataset.somenteLeitura === "true";

const TIPOS = [
    "Normal", "Fogo", "Água", "Planta", "Elétrico", "Gelo", "Lutador", "Veneno", "Terrestre",
    "Voador", "Psíquico", "Inseto", "Pedra", "Fantasma", "Dragão", "Sombrio", "Aço", "Fada"
];

const REGIOES = {
    1: "Kanto", 2: "Johto", 3: "Hoenn", 4: "Sinnoh", 5: "Unova",
    6: "Kalos", 7: "Alola", 8: "Galar", 9: "Paldea"
};
// Hisui (Legends: Arceus) também é da 8ª geração, como Galar
const REGIOES_EXTRAS = { 8: ["Hisui"] };

// Cor de fundo e cor do texto de cada tipo (chave sem acento).
// Tons escolhidos para que tipos parecidos não se confundam: cada um tem matiz
// e/ou luminosidade próprios (ex.: Gelo ciano-claro × Voador lavanda,
// Terrestre areia × Pedra marrom, Fogo laranja × Lutador vermelho × Dragão índigo).
const CORES_TIPOS = {
    normal: ["#cbbf9c", "#212121"],
    fogo: ["#f2782c", "#212121"],
    agua: ["#2a6fd6", "#fff"],
    planta: ["#4fb83a", "#212121"],
    eletrico: ["#f5d222", "#212121"],
    gelo: ["#9ce5e8", "#212121"],
    lutador: ["#b8262b", "#fff"],
    veneno: ["#a13fc4", "#fff"],
    terrestre: ["#d9a95f", "#212121"],
    voador: ["#aea4f2", "#212121"],
    psiquico: ["#d92f6c", "#fff"],
    inseto: ["#a6b51e", "#212121"],
    pedra: ["#7f5f36", "#fff"],
    fantasma: ["#5c3f72", "#fff"],
    dragao: ["#3a2fb8", "#fff"],
    sombrio: ["#3a3333", "#fff"],
    aco: ["#8aa6bf", "#212121"],
    fada: ["#f7b3de", "#212121"]
};

// Cores vibrantes usadas só nos botões do filtro por tipo
const CORES_FILTRO = {
    normal: "#b5b39f", fogo: "#ff6a13", agua: "#3b79f0", planta: "#16b838",
    eletrico: "#f2c200", gelo: "#1fbfe6", lutador: "#b5121b", veneno: "#b81fbd",
    terrestre: "#d69a52", voador: "#a08ee8", psiquico: "#ff2d77", inseto: "#8cc71c",
    pedra: "#5e4433", fantasma: "#6b2f8f", dragao: "#1a3fa6", sombrio: "#2e3d5c",
    aco: "#4f8a8a", fada: "#f2709f"
};

// Ícones próprios (SVG 24x24) para os botões de tipo. "var(--cor)" recorta detalhes na cor do botão.
const TRACO = 'fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"';
const ICONES_TIPOS = {
    normal: `<circle cx="12" cy="12" r="7.5" ${TRACO} stroke-width="3"/><circle cx="12" cy="12" r="2.5"/>`,
    fogo: `<path d="M12 2c.8 3.6 5.5 5.6 5.5 11a5.5 5.5 0 0 1-11 0c0-2.4 1.2-4.2 2.5-5.3-.1 2.1.8 3.5 2.1 3.8-.6-3.4.2-6.6.9-9.5z"/><path d="M12 13.5c1.4 1.1 2.2 2.2 2.2 3.5a2.2 2.2 0 0 1-4.4 0c0-1.3.9-2.4 2.2-3.5z" style="fill:var(--cor)"/>`,
    agua: `<path d="M12 2.5C9 7 5.8 10.6 5.8 14.6a6.2 6.2 0 0 0 12.4 0C18.2 10.6 15 7 12 2.5z"/><path d="M9 15.2a3 3 0 0 0 3 3" ${TRACO} stroke-width="1.8" style="stroke:var(--cor)"/>`,
    planta: `<path d="M4.5 19.5C4.5 10.5 10 4.8 20 4c-.6 10.2-6.3 15.5-15.5 15.5z"/><path d="M5 19L15 9" ${TRACO} stroke-width="1.8" style="stroke:var(--cor)"/>`,
    eletrico: `<path d="M13.5 2L4.5 13.5h6.2L9.5 22l9.5-12.2h-6.4z"/>`,
    gelo: `<g ${TRACO} stroke-width="2.2"><path d="M12 2.5v19M3.8 7.2l16.4 9.6M3.8 16.8l16.4-9.6"/><path d="M9.5 4.5L12 7l2.5-2.5M9.5 19.5L12 17l2.5 2.5"/></g>`,
    lutador: `<path d="M6 10.5V8.8a1.8 1.8 0 0 1 3.6 0V8a1.8 1.8 0 0 1 3.6 0v.6a1.8 1.8 0 0 1 3.6 0v1a1.8 1.8 0 0 1 3.2 1.1v3.6A6.7 6.7 0 0 1 13.3 21h-1.6A6.7 6.7 0 0 1 5 14.3v-2.1a1.7 1.7 0 0 1 1-1.7z"/><path d="M9.6 9v3M13.2 8.6v3.2M16.8 9.6v2.6" ${TRACO} stroke-width="1.4" style="stroke:var(--cor)"/>`,
    veneno: `<circle cx="10" cy="14" r="6.5"/><circle cx="17.5" cy="6.5" r="3.2"/><circle cx="19.5" cy="13.5" r="1.7"/><circle cx="8" cy="12.5" r="1.6" style="fill:var(--cor)"/>`,
    terrestre: `<path d="M1.8 20.5L8.8 7.5l4.2 6.4 3-4.2 6.2 10.8z"/><path d="M7.2 10.5l1.6 1.5 1.5-1.2" ${TRACO} stroke-width="1.4" style="stroke:var(--cor)"/>`,
    voador: `<path d="M2.5 16.5c6.8.4 12.8-3.6 19-12-.6 5.4-3.2 9-6.4 11.1 1.5.2 3-.2 4.6-1-2.3 3.6-6.6 5.6-11.8 5.4-2.5-.1-4.5-1.6-5.4-3.5z"/>`,
    psiquico: `<path d="M1.8 12S5.8 5.5 12 5.5 22.2 12 22.2 12 18.2 18.5 12 18.5 1.8 12 1.8 12z"/><circle cx="12" cy="12" r="4" style="fill:var(--cor)"/><circle cx="12" cy="12" r="1.7"/>`,
    inseto: `<ellipse cx="12" cy="14.5" rx="5" ry="6.5"/><circle cx="12" cy="6" r="2.6"/><path d="M10.5 4L8 1.8M13.5 4L16 1.8M7 12.5H3.5M7 16.5L4 18.5M17 12.5h3.5M17 16.5l3 2" ${TRACO} stroke-width="1.8"/><path d="M12 9.5v11" ${TRACO} stroke-width="1.4" style="stroke:var(--cor)"/>`,
    pedra: `<path d="M7.2 3.5h8.6l5.2 6.3-3.1 10.7H6.8L3 11z"/><path d="M8.5 9.5l3 2.5 3.5-1.5M11.5 12l-1 4.5" ${TRACO} stroke-width="1.4" style="stroke:var(--cor)"/>`,
    fantasma: `<path d="M5 21.5V11a7 7 0 0 1 14 0v10.5l-2.4-2-2.3 2-2.3-2-2.3 2-2.3-2z"/><ellipse cx="9.5" cy="11" rx="1.4" ry="2" style="fill:var(--cor)"/><ellipse cx="14.5" cy="11" rx="1.4" ry="2" style="fill:var(--cor)"/>`,
    dragao: `<path d="M3.5 20.5C3.8 11.8 9.2 5 20.5 3.5c-3.6 2.8-5.6 5.6-5.8 8.4 2-1.1 4-1.3 6-.6-4 .9-7.2 3.5-8.6 7.2-2.6-.6-5.4.1-8.6 2z"/><circle cx="14.6" cy="7.6" r="1.1" style="fill:var(--cor)"/>`,
    sombrio: `<path d="M15.5 2.8a9.5 9.5 0 1 0 5.9 15.6A8.2 8.2 0 0 1 15.5 2.8z"/>`,
    aco: `<circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="4" stroke-dasharray="3.3 2.98"/><circle cx="12" cy="12" r="5.6"/><circle cx="12" cy="12" r="2.3" style="fill:var(--cor)"/>`,
    fada: `<path d="M12 21.2S3.8 16 3.8 9.8A4.6 4.6 0 0 1 12 7a4.6 4.6 0 0 1 8.2 2.8c0 6.2-8.2 11.4-8.2 11.4z"/><path d="M12 9.6l.9 2 2.1.2-1.6 1.4.5 2.1-1.9-1.1-1.9 1.1.5-2.1-1.6-1.4 2.1-.2z" style="fill:var(--cor)"/>`
};

// ---------- Dropdown personalizado ----------
// O <select> original continua guardando o valor (escondido); o componente só cuida da aparência.
const ICONES_DROPDOWN = {
    regiao: `<path d="M12 21.5s-7-6.1-7-11.8a7 7 0 0 1 14 0c0 5.7-7 11.8-7 11.8z" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/><circle cx="12" cy="9.6" r="2.6" fill="currentColor"/>`,
    geracao: `<path d="M12 3l9 4.6-9 4.6-9-4.6z" fill="currentColor"/><path d="M3 12.2l9 4.6 9-4.6M3 16.6l9 4.6 9-4.6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/>`,
    funil: `<path d="M3.5 4.5h17l-6.6 8v6.2l-3.8 1.8v-8z" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/>`
};
const SETA_DROPDOWN = `<svg class="dropdown-seta" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><polyline points="6 9 12 15 18 9" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const dropdowns = [];
let contadorDropdown = 0;

function criarDropdown(container) {
    const select = container.querySelector("select");
    const compacto = container.classList.contains("dropdown-compacto");
    const rotulo = container.dataset.rotulo;
    const idLista = `dropdown-lista-${++contadorDropdown}`;

    const gatilho = document.createElement("button");
    gatilho.type = "button";
    gatilho.className = "dropdown-gatilho";
    gatilho.setAttribute("aria-haspopup", "listbox");
    gatilho.setAttribute("aria-expanded", "false");
    gatilho.setAttribute("aria-controls", idLista);
    gatilho.innerHTML = `
        <span class="dropdown-icone"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">${ICONES_DROPDOWN[container.dataset.icone]}</svg></span>
        ${compacto ? "" : `<span class="dropdown-textos"><small>${escapar(rotulo)}</small><strong class="dropdown-valor"></strong></span>${SETA_DROPDOWN}`}`;
    if (compacto) gatilho.title = rotulo;

    const lista = document.createElement("ul");
    lista.className = "dropdown-lista";
    lista.id = idLista;
    lista.setAttribute("role", "listbox");
    lista.setAttribute("aria-label", rotulo);
    lista.hidden = true;
    lista.innerHTML = (compacto ? `<li class="dropdown-titulo" role="presentation">${escapar(rotulo)} por</li>` : "") +
        [...select.options].map((opcao) => `
            <li role="option" tabindex="-1" data-valor="${escapar(opcao.value)}">
                <span class="opcao-marca" aria-hidden="true"></span>
                <span class="opcao-textos">
                    <span class="opcao-nome">${escapar(opcao.textContent)}</span>
                    ${opcao.dataset.detalhe ? `<small>${escapar(opcao.dataset.detalhe)}</small>` : ""}
                </span>
            </li>`).join("");

    container.append(gatilho, lista);
    const itens = () => [...lista.querySelectorAll('[role="option"]')];

    function sincronizar() {
        const opcao = select.selectedOptions[0];
        const texto = opcao ? (opcao.dataset.curto || opcao.textContent) : "";
        if (!compacto) container.querySelector(".dropdown-valor").textContent = texto;
        gatilho.setAttribute("aria-label", `${rotulo}: ${opcao ? opcao.textContent : ""}`);
        container.classList.toggle("ativo", !compacto && select.value !== "");
        for (const item of itens()) {
            item.setAttribute("aria-selected", String(item.dataset.valor === select.value));
        }
    }

    function abrir() {
        for (const outro of dropdowns) if (outro.container !== container) outro.fechar(false);
        lista.hidden = false;
        container.classList.add("aberto");
        gatilho.setAttribute("aria-expanded", "true");
        (itens().find((i) => i.getAttribute("aria-selected") === "true") || itens()[0]).focus();
    }

    function fechar(devolverFoco) {
        if (lista.hidden) return;
        lista.hidden = true;
        container.classList.remove("aberto");
        gatilho.setAttribute("aria-expanded", "false");
        if (devolverFoco) gatilho.focus();
    }

    function escolher(valor) {
        if (select.value !== valor) {
            select.value = valor;
            select.dispatchEvent(new Event("change"));
        }
        sincronizar();
        fechar(true);
    }

    gatilho.addEventListener("click", () => (lista.hidden ? abrir() : fechar(false)));
    gatilho.addEventListener("keydown", (evento) => {
        if (evento.key === "ArrowDown" || evento.key === "ArrowUp") {
            evento.preventDefault();
            abrir();
        }
    });
    lista.addEventListener("click", (evento) => {
        const item = evento.target.closest('[role="option"]');
        if (item) escolher(item.dataset.valor);
    });
    lista.addEventListener("keydown", (evento) => {
        const todos = itens();
        const atual = todos.indexOf(document.activeElement);
        const mover = (indice) => todos[(indice + todos.length) % todos.length].focus();
        switch (evento.key) {
            case "ArrowDown": evento.preventDefault(); mover(atual + 1); break;
            case "ArrowUp": evento.preventDefault(); mover(atual - 1); break;
            case "Home": evento.preventDefault(); mover(0); break;
            case "End": evento.preventDefault(); mover(todos.length - 1); break;
            case "Enter":
            case " ":
                evento.preventDefault();
                if (atual >= 0) escolher(todos[atual].dataset.valor);
                break;
            case "Escape": evento.preventDefault(); evento.stopPropagation(); fechar(true); break;
            case "Tab": fechar(false); break;
        }
    });

    sincronizar();
    dropdowns.push({ container, sincronizar, fechar });
}

document.addEventListener("click", (evento) => {
    for (const dropdown of dropdowns) {
        if (!dropdown.container.contains(evento.target)) dropdown.fechar(false);
    }
});

// ---------- Elementos da página ----------
const campoBusca = document.getElementById("campo-busca");
const filtroGeracao = document.getElementById("filtro-geracao");
const filtroRegiao = document.getElementById("filtro-regiao");
const seletorOrdem = document.getElementById("ordem");
const lista = document.getElementById("lista-pokemons");
const contador = document.getElementById("contador");
const mensagemVazio = document.getElementById("vazio");

const atalhosTipos = document.getElementById("atalhos-tipos");
const atalhoFavoritos = document.getElementById("atalho-favoritos");
const botaoLimparBusca = document.getElementById("botao-limpar-busca");
const botaoRedefinir = document.getElementById("botao-redefinir");

const modal = document.getElementById("modal");
const formCadastro = document.getElementById("form-cadastro");
const formErro = document.getElementById("form-erro");
const botaoSalvar = document.getElementById("botao-salvar");

const botaoCarregarMais = document.getElementById("botao-carregar-mais");

// Paginação: o back-end filtra e ordena o catálogo inteiro e devolve 24 por vez.
const POR_PAGINA = 24;
let pokemons = [];        // Pokémon já exibidos (páginas carregadas)
let totalPokemons = 0;    // números nacionais distintos que atendem aos filtros (formas regionais contam 1 vez)
let proximoInicio = 0;    // posição da próxima página no resultado do back-end
let temMais = false;
let consultaLista = 0;    // descarta respostas antigas (digitação rápida, filtros trocados)
let tipoSelecionado = "";
let somenteFavoritos = false;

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

function criarOpcoes(select, valores) {
    for (const [valor, texto] of valores) {
        const opcao = document.createElement("option");
        opcao.value = valor;
        opcao.textContent = texto;
        select.appendChild(opcao);
    }
}

function mostrarAviso(texto) {
    const aviso = document.getElementById("aviso");
    aviso.textContent = texto;
    aviso.hidden = false;
    clearTimeout(mostrarAviso.timer);
    mostrarAviso.timer = setTimeout(() => (aviso.hidden = true), 2800);
}

// ---------- Comunicação com o back-end ----------
function parametrosLista(inicio) {
    const parametros = new URLSearchParams();

    if (campoBusca.value.trim()) parametros.set("busca", campoBusca.value.trim());
    if (tipoSelecionado) parametros.set("tipo", tipoSelecionado);
    if (filtroGeracao.value) parametros.set("geracao", filtroGeracao.value);
    if (filtroRegiao.value) parametros.set("regiao", filtroRegiao.value);
    if (somenteFavoritos) parametros.set("favoritos", "1");
    parametros.set("ordem", seletorOrdem.value);
    parametros.set("inicio", inicio);
    parametros.set("limite", POR_PAGINA);

    return parametros;
}

async function buscarPagina(inicio) {
    const resposta = await fetch("/api/pokemons?" + parametrosLista(inicio));
    const dados = await resposta.json();
    if (!resposta.ok) throw new Error(dados.erro || "Não foi possível carregar o catálogo.");
    return dados;
}

// Primeira página com os filtros atuais: recria a lista
async function carregarPokemons() {
    atualizarFiltrosVisuais();
    const id = ++consultaLista;
    botaoCarregarMais.disabled = true;

    try {
        const dados = await buscarPagina(0);
        if (id !== consultaLista) return;
        pokemons = [];
        lista.innerHTML = "";
        adicionarCards(dados.pokemons);
        atualizarPaginacao(dados);
    } catch (erro) {
        if (id !== consultaLista) return;
        contador.textContent = "Não foi possível carregar o catálogo.";
        mostrarAviso(erro.message || "Confira sua conexão e tente novamente.");
    } finally {
        if (id === consultaLista) botaoCarregarMais.disabled = false;
    }
}

// Próxima página: só acrescenta os novos cards (os GIFs já exibidos não recarregam)
async function carregarMais() {
    if (!temMais || botaoCarregarMais.disabled) return;
    const id = consultaLista;
    botaoCarregarMais.disabled = true;
    botaoCarregarMais.textContent = "Carregando...";

    try {
        const dados = await buscarPagina(proximoInicio);
        if (id !== consultaLista) return;
        adicionarCards(dados.pokemons);
        atualizarPaginacao(dados);
    } catch (erro) {
        if (id === consultaLista) mostrarAviso(erro.message || "Confira sua conexão e tente novamente.");
    } finally {
        botaoCarregarMais.textContent = "Carregar mais Pokémon";
        if (id === consultaLista) botaoCarregarMais.disabled = false;
    }
}

// ---------- Atalhos de tipo, favoritos e limpar ----------
function criarAtalhosTipos() {
    for (const tipo of TIPOS) {
        const cor = CORES_FILTRO[normalizar(tipo)];
        const botao = document.createElement("button");
        botao.type = "button";
        botao.className = "chip-tipo";
        botao.dataset.tipo = tipo;
        botao.style.setProperty("--cor", cor);
        botao.title = tipo;
        botao.innerHTML = `
            <svg class="chip-icone" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${ICONES_TIPOS[normalizar(tipo)]}</svg>
            <span class="chip-nome">${escapar(tipo)}</span>`;
        botao.addEventListener("click", () => {
            tipoSelecionado = tipoSelecionado === tipo ? "" : tipo;
            carregarPokemons();
        });
        atalhosTipos.appendChild(botao);
    }
}

function atualizarFiltrosVisuais() {
    atalhosTipos.classList.toggle("tem-selecao", Boolean(tipoSelecionado));
    const tipoAtivo = document.getElementById("tipo-ativo");
    tipoAtivo.hidden = !tipoSelecionado;
    tipoAtivo.textContent = tipoSelecionado ? `· ${tipoSelecionado}` : "";
    for (const botao of atalhosTipos.children) {
        const ativo = botao.dataset.tipo === tipoSelecionado;
        botao.classList.toggle("ativo", ativo);
        botao.setAttribute("aria-pressed", String(ativo));
    }
    atalhoFavoritos.classList.toggle("ativo", somenteFavoritos);
    atalhoFavoritos.setAttribute("aria-pressed", String(somenteFavoritos));
    for (const dropdown of dropdowns) dropdown.sincronizar();

    botaoLimparBusca.hidden = !campoBusca.value;
    botaoRedefinir.hidden = !filtrosAtivos();
}

function filtrosAtivos() {
    return Boolean(campoBusca.value.trim() || tipoSelecionado || somenteFavoritos
        || filtroRegiao.value || filtroGeracao.value);
}

atalhoFavoritos.addEventListener("click", () => {
    somenteFavoritos = !somenteFavoritos;
    carregarPokemons();
});

botaoLimparBusca.addEventListener("click", () => {
    campoBusca.value = "";
    campoBusca.focus();
    carregarPokemons();
});

// ---------- Identificação de cada variação ----------
// O back-end identifica cada Pokémon pelo número (na URL) + nome (Catalogo.buscar_por_numero).
function parametrosVariacao(pokemon) {
    return new URLSearchParams({ nome: pokemon.nome });
}

function descreverVariacao(pokemon) {
    return pokemon.nome;
}

// Shiny é só visual: guarda quais cards estão mostrando o sprite shiny (não vai para o CSV)
const cardsShiny = new Set();

function chavePokemon(pokemon) {
    return `${pokemon.numero_pokedex}|${pokemon.nome}`;
}

async function alternarFavorito(pokemon) {
    const url = `/api/pokemons/${pokemon.numero_pokedex}/favorito?${parametrosVariacao(pokemon)}`;
    const resposta = await fetch(url, { method: "POST" });
    const dados = await resposta.json();

    if (!resposta.ok) {
        mostrarAviso(dados.erro);
        return;
    }

    mostrarAviso(dados.favorito
        ? `${descreverVariacao(dados)} foi adicionado aos favoritos!`
        : `${descreverVariacao(dados)} foi removido dos favoritos.`);

    // Atualiza só o card afetado: as páginas já carregadas continuam na tela
    if (somenteFavoritos && !dados.favorito) {
        retirarCard(pokemon);
        return;
    }
    pokemon.favorito = dados.favorito;
    const botao = cardDe(pokemon)?.querySelector(".card-favorito");
    if (botao) {
        botao.classList.toggle("ativo", dados.favorito);
        botao.title = dados.favorito ? "Desfavoritar" : "Favoritar";
    }
}

async function removerPokemon(pokemon) {
    if (!confirm(`Deseja remover ${descreverVariacao(pokemon)} do catálogo?`)) return;

    const url = `/api/pokemons/${pokemon.numero_pokedex}?${parametrosVariacao(pokemon)}`;
    const resposta = await fetch(url, { method: "DELETE" });
    const dados = await resposta.json();

    if (resposta.ok) cardsShiny.delete(chavePokemon(pokemon));
    mostrarAviso(resposta.ok
        ? `${descreverVariacao(pokemon)} foi removido do catálogo.`
        : dados.erro);
    if (resposta.ok) {
        cacheSugestoes.clear();
        retirarCard(pokemon);
    } else carregarPokemons();
}

const cadNome = document.getElementById("cad-nome");
const cadNumero = document.getElementById("cad-numero");
const spritePreview = document.getElementById("sprite-preview");
const spriteStatus = document.getElementById("sprite-status");
const alternativa = document.getElementById("sprite-alternativa");
const usarNumero = document.getElementById("usar-numero");
const cadTipo1 = document.getElementById("cad-tipo1");
const cadTipo2 = document.getElementById("cad-tipo2");
const cadGeracao = document.getElementById("cad-geracao");
const cadRegiao = document.getElementById("cad-regiao");
const cadEstagio = document.getElementById("cad-estagio");
const numeroAviso = document.getElementById("numero-aviso");
const pokedexTopo = document.querySelector(".pokedex-topo");
const previaNome = document.getElementById("previa-nome");
const previaNumero = document.getElementById("previa-numero");
const previaDetalhe = document.getElementById("previa-detalhe");
const previaTipos = document.getElementById("previa-tipos");
const cadDescricao = document.getElementById("cad-descricao");
const infoStatus = document.getElementById("info-status");
const formGrade = formCadastro.querySelector(".form-grade");
let buscaSprite = 0;
let timerSprite;
let buscaInfo = 0;
let dadosOficiais = null; // atributos da PokéAPI do Pokémon escolhido (somente leitura no formulário)
let preenchendo = false;
let modoSprite = "nome"; // "nome", "numero" ou "atual" (foto já salva, na edição)
let pokemonEditando = null; // variação sendo editada (null = cadastro novo)

// LEDs do topo indicam o estado da busca: "buscando", "ok" ou "erro"
function definirEstado(estado, topo = pokedexTopo) {
    topo.dataset.estado = estado || "";
}

function urlPorNumero(numero) {
    return `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${numero}.png`;
}

function limparSprite() {
    buscaSprite++;
    buscaInfo++;
    indicarCarregamento(false);
    infoStatus.textContent = "";
    clearTimeout(timerSprite);
    spriteReserva = "";
    spritePreview.hidden = true;
    spritePreview.removeAttribute("src");
    alternativa.hidden = true;
    usarNumero.checked = false;
    modoSprite = "nome";
    definirEstado("");
    spriteStatus.textContent = "Digite o nome para visualizar a imagem.";
}

// Na edição, se o nome continua o do cadastro, o servidor mantém a foto
// salva; então a prévia mostra essa mesma foto.
function chaveNome(nome) {
    return normalizar(nome).replace(/[^a-z0-9]/g, "");
}

function mantemFotoAtual() {
    return Boolean(pokemonEditando) && chaveNome(cadNome.value) === chaveNome(pokemonEditando.nome);
}

// PNG estático (gen5) tentado uma única vez quando o GIF não carregar
let spriteReserva = "";

function mostrarFotoAtual() {
    buscaSprite++;
    modoSprite = "atual";
    definirEstado("buscando");
    spriteStatus.textContent = "Carregando imagem atual...";
    spriteReserva = pokemonEditando.foto_estatica || "";
    spritePreview.src = pokemonEditando.foto;
}

// Sprite (buscar_foto) que veio junto com os dados oficiais; sem nova consulta
function visualizarSprite() {
    if (cadNome.value.trim() && mantemFotoAtual()) {
        mostrarFotoAtual();
        return;
    }
    buscaSprite++;
    if (!dadosOficiais) return;
    modoSprite = "nome";
    definirEstado("buscando");
    spriteStatus.textContent = "Buscando imagem...";
    // A confirmação só aparece quando a imagem realmente carregar (evento "load")
    spriteReserva = dadosOficiais.foto_estatica || "";
    spritePreview.src = dadosOficiais.foto;
}

// Indicador de carregamento do preenchimento automático (mesmos LEDs das abas de batalha)
function indicarCarregamento(ativo) {
    preenchendo = ativo;
    formGrade.setAttribute("aria-busy", String(ativo));
    formCadastro.classList.toggle("preenchendo", ativo);
    if (ativo) {
        infoStatus.innerHTML = '<span class="aba-carregando" aria-hidden="true"><i></i><i></i><i></i></span>'
            + "Buscando os dados na PokéAPI...";
    }
}

// Campos que vêm da PokéAPI: ficam vazios até um Pokémon válido ser escolhido
function limparDadosOficiais() {
    dadosOficiais = null;
    cadNumero.value = "";
    for (const select of [cadTipo1, cadTipo2, cadGeracao, cadRegiao, cadEstagio]) select.value = "";
    cadDescricao.value = "";
}

function aplicarDadosOficiais(dados) {
    dadosOficiais = dados;
    cadNome.value = dados.nome;
    cadNumero.value = dados.numero_pokedex;
    selecionarValor(cadTipo1, dados.tipo1);
    selecionarValor(cadTipo2, dados.tipo2 || "");
    selecionarValor(cadGeracao, dados.geracao);
    selecionarValor(cadRegiao, dados.regiao);
    selecionarValor(cadEstagio, dados.estagio_evolucao);
    cadDescricao.value = dados.descricao;
    sincronizarTipos();
}

// Preenchimento automático em uma única consulta (buscar_dados_oficiais do jogo.py, via
// /api/informacoes): nome oficial, número, sprite, tipos, geração, região, estágio e descrição.
async function preencherAutomaticamente() {
    const nome = cadNome.value.trim();
    const id = ++buscaInfo;
    if (!nome) return;
    buscaSprite++;
    indicarCarregamento(true);
    definirEstado("buscando");
    spriteStatus.textContent = "Buscando os dados do Pokémon...";
    try {
        const resposta = await fetch("/api/informacoes?" + new URLSearchParams({nome}));
        const dados = await resposta.json();
        if (id !== buscaInfo || modal.hidden) return;
        indicarCarregamento(false);
        if (!resposta.ok) {
            // 404: o Pokémon (ou a forma regional) não existe e não poderá ser salvo.
            // 503: falha de conexão; basta escolher o Pokémon de novo ou tentar salvar.
            definirEstado("erro");
            spriteStatus.textContent = resposta.status === 404
                ? "Pokémon não encontrado."
                : "Não foi possível buscar os dados.";
            infoStatus.textContent = resposta.status === 404
                ? dados.erro
                : `${dados.erro} Tente novamente em instantes.`;
            return;
        }
        aplicarDadosOficiais(dados);
        infoStatus.textContent = "Dados preenchidos automaticamente pela PokéAPI.";
        if (usarNumero.checked) visualizarAlternativa();
        else visualizarSprite();
        atualizarPrevia();
        agendarVerificacaoNumero();
    } catch {
        if (id !== buscaInfo) return;
        indicarCarregamento(false);
        definirEstado("erro");
        spriteStatus.textContent = "Não foi possível buscar os dados.";
        infoStatus.textContent = "Não foi possível conectar ao servidor local.";
    }
}

cadNome.addEventListener("input", () => {
    limparSprite();
    limparDadosOficiais();
    agendarVerificacaoNumero();
    if (cadNome.value.trim()) {
        timerSprite = setTimeout(preencherAutomaticamente, 450);
    }
});

// ---------- Autocomplete do nome (sugerir_pokemon do jogo.py, via /api/sugestoes) ----------
// A lista da PokéAPI fica em cache no servidor; aqui cada termo já pesquisado também é guardado.
const listaSugestoes = document.getElementById("sugestoes-nome");
const cacheSugestoes = new Map();
let sugestoes = [];
let sugestaoAtiva = -1;
let timerSugestoes;
let buscaSugestoes = 0;

function opcoesSugestoes() {
    return [...listaSugestoes.querySelectorAll('[role="option"]')];
}

function fecharSugestoes() {
    buscaSugestoes++;
    clearTimeout(timerSugestoes);
    listaSugestoes.hidden = true;
    listaSugestoes.innerHTML = "";
    sugestoes = [];
    sugestaoAtiva = -1;
    cadNome.setAttribute("aria-expanded", "false");
    cadNome.removeAttribute("aria-activedescendant");
}

function marcarSugestao(indice) {
    sugestaoAtiva = indice;
    opcoesSugestoes().forEach((item, i) => item.setAttribute("aria-selected", String(i === indice)));
    if (indice < 0) {
        cadNome.removeAttribute("aria-activedescendant");
        return;
    }
    cadNome.setAttribute("aria-activedescendant", `sugestao-${indice}`);
    opcoesSugestoes()[indice].scrollIntoView({ block: "nearest" });
}

function mostrarSugestoes(lista) {
    if (!lista.length || document.activeElement !== cadNome) {
        fecharSugestoes();
        return;
    }
    sugestoes = lista;
    sugestaoAtiva = -1;
    const titulo = lista.every((s) => s.aproximado) ? "Você quis dizer?" : "Pokémon da PokéAPI";
    listaSugestoes.innerHTML = `<li class="dropdown-titulo" role="presentation">${titulo}</li>` +
        lista.map((s, i) => `
            <li role="option" id="sugestao-${i}" aria-selected="false" data-indice="${i}">
                <span class="opcao-textos">
                    <span class="opcao-nome">${escapar(s.nome)}</span>
                    <small>${formatarNumero(s.numero_pokedex)}${/-(alola|galar|hisui|paldea)$/i.test(s.nome) ? " · forma regional" : ""}</small>
                </span>
                ${s.cadastrado ? '<span class="selo-cadastrado">Já cadastrado</span>' : ""}
            </li>`).join("");
    listaSugestoes.hidden = false;
    cadNome.setAttribute("aria-expanded", "true");
}

async function carregarSugestoes(termo) {
    const id = ++buscaSugestoes;
    const chave = termo.toLowerCase();
    try {
        let lista = cacheSugestoes.get(chave);
        if (!lista) {
            const resposta = await fetch("/api/sugestoes?" + new URLSearchParams({ nome: termo }));
            if (!resposta.ok) throw new Error();
            lista = await resposta.json();
            cacheSugestoes.set(chave, lista);
        }
        if (id === buscaSugestoes && !modal.hidden) mostrarSugestoes(lista);
    } catch {
        // Sem a lista da PokéAPI o cadastro continua; o servidor valida o nome ao salvar
        if (id === buscaSugestoes) fecharSugestoes();
    }
}

// Escolher a sugestão preenche todo o formulário de uma vez (preencherAutomaticamente)
function escolherSugestao(indice) {
    const sugestao = sugestoes[indice];
    if (!sugestao) return;
    fecharSugestoes();
    cadNome.value = sugestao.nome;
    limparSprite();
    limparDadosOficiais();
    cadNumero.value = sugestao.numero_pokedex;
    atualizarPrevia();
    preencherAutomaticamente();
}

cadNome.addEventListener("input", () => {
    const termo = cadNome.value.trim();
    if (termo.length < 2) {
        fecharSugestoes();
        return;
    }
    clearTimeout(timerSugestoes);
    timerSugestoes = setTimeout(() => carregarSugestoes(termo), 200);
});

cadNome.addEventListener("keydown", (evento) => {
    if (listaSugestoes.hidden) return;
    const total = sugestoes.length;
    switch (evento.key) {
        case "ArrowDown":
            evento.preventDefault();
            marcarSugestao((sugestaoAtiva + 1) % total);
            break;
        case "ArrowUp":
            evento.preventDefault();
            marcarSugestao((sugestaoAtiva - 1 + total) % total);
            break;
        case "Enter":
            if (sugestaoAtiva >= 0) {
                evento.preventDefault();
                escolherSugestao(sugestaoAtiva);
            }
            break;
        case "Escape":
            // Fecha só a lista, sem fechar o formulário
            evento.preventDefault();
            evento.stopPropagation();
            fecharSugestoes();
            break;
        case "Tab":
            fecharSugestoes();
            break;
    }
});

cadNome.addEventListener("blur", fecharSugestoes);
// mousedown sem perder o foco do campo; o clique escolhe a sugestão
listaSugestoes.addEventListener("mousedown", (evento) => evento.preventDefault());
listaSugestoes.addEventListener("click", (evento) => {
    const item = evento.target.closest('[role="option"]');
    if (item) escolherSugestao(Number(item.dataset.indice));
});

function visualizarAlternativa() {
    if (!usarNumero.checked) {
        // Volta ao sprite pelo nome
        spritePreview.hidden = true;
        visualizarSprite();
        return;
    }
    modoSprite = "numero";
    buscaSprite++;
    spriteReserva = "";
    const numero = Number(cadNumero.value);
    if (!Number.isInteger(numero) || numero < 1 || numero > 1025) {
        spritePreview.hidden = true;
        definirEstado("erro");
        spriteStatus.textContent = "Informe um número de 1 a 1025.";
        return;
    }
    definirEstado("buscando");
    spriteStatus.textContent = "Buscando imagem pelo número...";
    spritePreview.src = urlPorNumero(numero);
}
usarNumero.addEventListener("change", visualizarAlternativa);

spritePreview.addEventListener("load", () => {
    if (modal.hidden || !spritePreview.getAttribute("src")) return;
    spritePreview.hidden = false;
    definirEstado("ok");
    spriteStatus.textContent = modoSprite === "numero"
        ? "Imagem pelo número informado; confira se corresponde ao nome."
        : modoSprite === "atual" ? "Imagem atual do Pokémon."
        : "Imagem encontrada!";
});
spritePreview.addEventListener("error", () => {
    if (modal.hidden || !spritePreview.getAttribute("src")) return;
    // Sem GIF animado: troca pelo PNG estático correspondente (continua pixel art)
    if (modoSprite !== "numero" && spriteReserva && spritePreview.getAttribute("src") !== spriteReserva) {
        spritePreview.src = spriteReserva;
        spriteReserva = "";
        return;
    }
    spritePreview.hidden = true;
    definirEstado("erro");
    if (modoSprite === "numero") {
        spriteStatus.textContent = "Não há imagem para esse número.";
    } else if (modoSprite === "atual") {
        spriteStatus.textContent = "Não foi possível carregar a imagem atual. Você pode usar a imagem pelo número.";
        alternativa.hidden = false;
    } else {
        spriteStatus.textContent = "Imagem não encontrada. Confira a grafia do nome ou use o número.";
        alternativa.hidden = false;
    }
});

// ---------- Prévia ao vivo do card ----------
function atualizarPrevia() {
    previaNome.textContent = cadNome.value.trim() || "???";
    const numero = Number(cadNumero.value);
    previaNumero.textContent = cadNumero.value && Number.isInteger(numero) && numero > 0
        ? formatarNumero(numero)
        : "Nº ????";
    previaDetalhe.textContent = cadGeracao.value
        ? `${cadRegiao.value} · Geração ${cadGeracao.value} · Estágio ${cadEstagio.value}`
        : "";
    let tipos = cadTipo1.value ? criarTipo(cadTipo1.value) : "";
    if (cadTipo2.value) tipos += criarTipo(cadTipo2.value);
    previaTipos.innerHTML = tipos;
}

// Tipo 2 não pode repetir o Tipo 1
function sincronizarTipos() {
    for (const opcao of cadTipo2.options) {
        opcao.disabled = opcao.value !== "" && opcao.value === cadTipo1.value;
    }
    if (cadTipo2.value === cadTipo1.value) cadTipo2.value = "";
}

// ---------- Aviso de número já cadastrado ----------
let timerNumero;
let buscaNumero = 0;

function marcarNumero(mensagem) {
    numeroAviso.textContent = mensagem;
    if (mensagem) cadNumero.setAttribute("aria-invalid", "true");
    else cadNumero.removeAttribute("aria-invalid");
}

async function verificarNumero() {
    const numero = Number(cadNumero.value);
    const id = ++buscaNumero;
    marcarNumero("");
    // Na edição, a regra de duplicidade é só a do Catalogo.atualizar_pokemon (no servidor)
    if (pokemonEditando) return;
    const nome = cadNome.value.trim();
    if (!nome || !cadNumero.value || !Number.isInteger(numero) || numero < 1) return;
    try {
        // Conflito = mesmo número + mesmo nome (Catalogo.buscar_por_numero no servidor)
        const resposta = await fetch(`/api/pokemons/${numero}?` + new URLSearchParams({nome}));
        if (id !== buscaNumero || modal.hidden) return;
        if (resposta.ok) {
            const existente = await resposta.json();
            marcarNumero(`Já usado por ${descreverVariacao(existente)}.`);
        }
    } catch {
        // Sem conexão: o servidor valida de novo ao cadastrar
    }
}

function agendarVerificacaoNumero() {
    clearTimeout(timerNumero);
    marcarNumero("");
    timerNumero = setTimeout(verificarNumero, 350);
}

cadNumero.addEventListener("input", () => {
    if (usarNumero.checked) visualizarAlternativa();
    agendarVerificacaoNumero();
});
cadTipo1.addEventListener("change", sincronizarTipos);
formCadastro.addEventListener("input", atualizarPrevia);
formCadastro.addEventListener("change", atualizarPrevia);

async function cadastrarPokemon(evento) {
    evento.preventDefault();
    formErro.hidden = true;

    // Os atributos só podem ser salvos depois do preenchimento automático pela PokéAPI
    if (!dadosOficiais) {
        formErro.textContent = preenchendo
            ? "Aguarde: os dados do Pokémon ainda estão sendo carregados."
            : "Escolha um Pokémon válido pelo nome para preencher os dados automaticamente.";
        formErro.hidden = false;
        if (!preenchendo && cadNome.value.trim()) preencherAutomaticamente();
        cadNome.focus();
        return;
    }

    if (cadNumero.getAttribute("aria-invalid") === "true") {
        formErro.textContent = `Escolha outro Pokémon: ${numeroAviso.textContent}`;
        formErro.hidden = false;
        cadNome.focus();
        return;
    }

    // Os selects somente leitura (desabilitados) não entram no FormData
    const dados = Object.fromEntries(new FormData(formCadastro));
    for (const select of [cadTipo1, cadTipo2, cadGeracao, cadRegiao, cadEstagio]) {
        dados[select.name] = select.value;
    }
    dados.usar_numero = usarNumero.checked;

    const editando = pokemonEditando;
    const url = editando
        ? `/api/pokemons/${editando.numero_pokedex}?${parametrosVariacao(editando)}`
        : "/api/pokemons";

    botaoSalvar.disabled = true;
    botaoSalvar.textContent = "Salvando...";

    try {
        const resposta = await fetch(url, {
            method: editando ? "PUT" : "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(dados)
        });
        const resultado = await resposta.json();

        if (!resposta.ok) {
            if ([503, 504].includes(resposta.status)) alternativa.hidden = false;
            if (resposta.status === 409 && !editando) {
                marcarNumero("Esse Pokémon já está cadastrado.");
                cadNome.focus();
            }
            formErro.textContent = resultado.erro;
            formErro.hidden = false;
            return;
        }

        // O nome pode ter mudado: o card editado continua com o shiny que estava
        if (editando && cardsShiny.delete(chavePokemon(editando))) cardsShiny.add(chavePokemon(resultado));
        cacheSugestoes.clear(); // o selo "Já cadastrado" das sugestões mudou
        fecharModal();
        mostrarAviso(editando
            ? `As alterações de ${descreverVariacao(resultado)} foram salvas!`
            : `O Pokémon ${resultado.nome} foi adicionado ao catálogo!`);
        // Edição sem filtros: troca só o card, mantendo as páginas carregadas.
        // Com filtros (o Pokémon pode deixar de atender) ou cadastro novo: recarrega.
        if (editando && !filtrosAtivos()) substituirCard(editando, resultado);
        else carregarPokemons();
    } catch (erro) {
        formErro.textContent = "Não foi possível conectar ao servidor.";
        formErro.hidden = false;
    } finally {
        botaoSalvar.disabled = false;
        botaoSalvar.textContent = editando ? "Salvar alterações" : "Cadastrar";
    }
}

// ---------- Exibição ----------
// A ordenação ("Organizar por") é feita no back-end, sobre o catálogo inteiro (parâmetro "ordem").
function criarTipo(tipo) {
    const [fundo, texto] = CORES_TIPOS[normalizar(tipo)] || ["#a4acaf", "#212121"];
    return `<span class="tipo" style="background:${fundo};color:${texto}">${escapar(tipo)}</span>`;
}

// ---------- Transformação Shiny (card e detalhes) ----------
// Ativar: o sprite clareia, estrelas de 4 pontas giram ao redor, faíscas se espalham e,
// no auge do brilho, o sprite troca para o Shiny. Desativar: esmaece e troca suavemente.
// O efeito fica numa camada absoluta (.efeito-shiny) e só usa transform/opacity/filter,
// então não desloca o layout. Cada "palco" guarda um número da troca atual: cliques
// rápidos cancelam a anterior sem deixar estrelas ou classes presas.
const DURACAO_SHINY = 800; // ms (deve acompanhar o CSS)
const TROCA_SHINY = 300;   // ms: momento da troca do sprite, no auge do brilho
const trocasShiny = new WeakMap();

function cancelarShiny(palco) {
    trocasShiny.set(palco, (trocasShiny.get(palco) || 0) + 1);
    palco.classList.remove("shiny-ativando", "shiny-desativando");
    for (const efeito of palco.querySelectorAll(".efeito-shiny")) efeito.remove();
}

function criarEfeitoShiny(palco, imagem) {
    const efeito = document.createElement("span");
    efeito.className = "efeito-shiny";
    efeito.setAttribute("aria-hidden", "true");
    efeito.innerHTML = `<b class="aura-shiny"></b>`;
    const raio = Math.max(36, (imagem.offsetWidth || 120) * 0.5);
    const adicionar = (classe, quantidade, distancia, atrasoMaximo, tamanhos) => {
        for (let i = 0; i < quantidade; i++) {
            const angulo = (i / quantidade) * 2 * Math.PI + Math.random() * 0.6;
            const raioItem = raio * (distancia + Math.random() * 0.45);
            const item = document.createElement("i");
            item.className = classe;
            item.style.setProperty("--x", `${Math.round(Math.cos(angulo) * raioItem)}px`);
            item.style.setProperty("--y", `${Math.round(Math.sin(angulo) * raioItem)}px`);
            item.style.setProperty("--atraso", `${Math.round(Math.random() * atrasoMaximo)}ms`);
            item.style.setProperty("--tamanho", `${tamanhos[0] + Math.round(Math.random() * (tamanhos[1] - tamanhos[0]))}px`);
            efeito.appendChild(item);
        }
    };
    adicionar("estrela", 8, 0.55, 220, [16, 26]);
    adicionar("faisca", 12, 0.8, 150, [3, 6]);
    palco.appendChild(efeito);
}

// A animação começa na hora; o sprite novo carrega em paralelo (carregando = Promise da URL)
// e trocar(url) é chamada no auge do brilho. Devolve false se foi cancelada.
async function animarShiny(palco, imagem, ativar, carregando, trocar) {
    cancelarShiny(palco);
    const id = trocasShiny.get(palco);
    void palco.offsetWidth; // reinicia as animações mesmo em cliques seguidos
    palco.classList.add(ativar ? "shiny-ativando" : "shiny-desativando");
    if (ativar) criarEfeitoShiny(palco, imagem);

    const [url] = await Promise.all([carregando, esperar(TROCA_SHINY)]);
    if (trocasShiny.get(palco) !== id) return false;
    trocar(url);

    await esperar(DURACAO_SHINY - TROCA_SHINY);
    if (trocasShiny.get(palco) === id) cancelarShiny(palco);
    return true;
}

// Ícone de brilho usado nos botões shiny
const ICONE_SHINY = `
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
        <path d="M10 5.5Q10 14 18.5 14Q10 14 10 22.5Q10 14 1.5 14Q10 14 10 5.5Z" fill="currentColor"/>
        <path d="M18 1.5Q18 6 22.5 6Q18 6 18 10.5Q18 6 13.5 6Q18 6 18 1.5Z" fill="currentColor"/>
    </svg>`;

function criarCard(pokemon, indice) {
    const item = document.createElement("li");
    const chave = chavePokemon(pokemon);
    // "Shiny: todos" ligado: os cards carregados depois também já nascem shiny
    if (shinyTodos) cardsShiny.add(chave);
    let shinyCard = cardsShiny.has(chave);
    item.className = shinyCard ? "card card-e-shiny" : "card";
    item.dataset.chave = chave;
    item.style.animationDelay = `${Math.min(indice, 12) * 30}ms`;
    item.tabIndex = 0;
    item.setAttribute("aria-label", `Ver detalhes de ${pokemon.nome}`);

    let tipos = criarTipo(pokemon.tipo1);
    if (pokemon.tipo2) tipos += criarTipo(pokemon.tipo2);

    item.innerHTML = `
        <div class="card-imagem">
            <img class="card-sprite" src="${escapar(shinyCard ? pokemon.foto_shiny : pokemon.foto)}" alt="${escapar(pokemon.nome)}" loading="lazy" decoding="async">
            <span class="card-interrogacao" aria-hidden="true">?</span>
            <img class="card-sombra" alt="" decoding="async">
            <button type="button" class="card-favorito ${pokemon.favorito ? "ativo" : ""}"
                    title="${pokemon.favorito ? "Desfavoritar" : "Favoritar"}">
                <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
                    <path d="M12 2.5l2.9 6 6.6.8-4.9 4.6 1.3 6.6L12 17.2l-5.9 3.3 1.3-6.6L2.5 9.3l6.6-.8z"
                          fill="currentColor"/>
                </svg>
            </button>
            <button type="button" class="card-shiny" aria-pressed="${shinyCard}"
                    title="${shinyCard ? "Ver sprite normal" : "Ver sprite shiny"}">
                ${ICONE_SHINY}
                <span class="visualmente-oculto">Shiny</span>
            </button>
            <button type="button" class="card-remover" title="Remover">
                <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                    <path d="M9 3h6l1 2h4v2H4V5h4zM6 9h12l-1 12H7z" fill="currentColor"/>
                </svg>
            </button>
            <button type="button" class="card-editar" title="Editar">
                <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                    <path d="M4 17.2V20h2.8l9.6-9.6-2.8-2.8zM18.7 8.1a1 1 0 0 0 0-1.4l-1.4-1.4a1 1 0 0 0-1.4 0l-1.2 1.2 2.8 2.8z" fill="currentColor"/>
                </svg>
            </button>
        </div>
        <div class="card-info">
            <p class="card-numero">${formatarNumero(pokemon.numero_pokedex)}</p>
            <h3 class="card-nome">${escapar(pokemon.nome)}</h3>
            <p class="card-detalhe">${escapar(pokemon.regiao)} · Geração ${pokemon.geracao} · Estágio ${pokemon.estagio_evolucao}</p>
            <div class="tipos">${tipos}</div>
        </div>
    `;

    if (SOMENTE_LEITURA) {
        for (const botao of item.querySelectorAll(".card-favorito, .card-editar, .card-remover")) {
            botao.disabled = true;
        }
    }

    item.querySelector(".card-favorito")
        .addEventListener("click", () => alternarFavorito(pokemon));
    item.querySelector(".card-remover")
        .addEventListener("click", () => removerPokemon(pokemon));
    item.querySelector(".card-editar")
        .addEventListener("click", () => abrirModal(pokemon));

    // Sem GIF animado: troca pelo PNG estático (só se o erro for da imagem atual)
    const imagemCard = item.querySelector(".card-sprite");
    imagemCard.addEventListener("error", () => {
        const animado = shinyCard ? pokemon.foto_shiny : pokemon.foto;
        const estatico = shinyCard ? pokemon.foto_shiny_estatica : pokemon.foto_estatica;
        if (estatico && imagemCard.getAttribute("src") === animado) imagemCard.src = estatico;
    });

    // Alterna entre o sprite normal e o shiny sem alterar o cadastro.
    // animar = false troca na hora (cards fora da tela ou ocultos no modo silhueta).
    const botaoShinyCard = item.querySelector(".card-shiny");
    const caixaImagem = item.querySelector(".card-imagem");
    function definirShiny(ativar, animar = true) {
        if (shinyCard === ativar) return;
        shinyCard = ativar;
        if (ativar) cardsShiny.add(chave);
        else cardsShiny.delete(chave);
        botaoShinyCard.setAttribute("aria-pressed", String(ativar));
        botaoShinyCard.title = ativar ? "Ver sprite normal" : "Ver sprite shiny";

        const animado = ativar ? pokemon.foto_shiny : pokemon.foto;
        const estatico = ativar ? pokemon.foto_shiny_estatica : pokemon.foto_estatica;
        const trocar = (url) => {
            imagemCard.src = url || animado;
            item.classList.toggle("card-e-shiny", ativar);
        };
        if (!animar) {
            cancelarShiny(caixaImagem);
            trocar(animado); // sem GIF, o "error" acima cai no PNG
            return;
        }
        // Pré-carrega o sprite (GIF ou, se faltar, o PNG) durante o brilho: a troca não pisca
        animarShiny(caixaImagem, imagemCard, ativar, carregarImagem([animado, estatico]), trocar);
    }
    botaoShinyCard.addEventListener("click", () => definirShiny(!shinyCard));

    // Modo silhueta: "?" enquanto oculto; depois, a sombra do PNG estático (filter: brightness(0) no CSS)
    const sombra = item.querySelector(".card-sombra");
    sombra.addEventListener("error", () => {
        // Sem PNG estático: tenta o GIF (também escurecido); sem nenhum, volta ao "?"
        if (pokemon.foto && sombra.getAttribute("src") !== pokemon.foto) sombra.src = pokemon.foto;
        else item.classList.add("sem-sombra");
    });
    function aplicarSilhueta() {
        const revelada = silhuetasReveladas.has(chave);
        const oculto = modoSilhueta && !revelada;
        const silhueta = modoSilhueta && revelada;
        item.classList.toggle("card-oculto", oculto);
        item.classList.toggle("card-silhueta", silhueta);
        if (silhueta && !sombra.getAttribute("src")) {
            sombra.src = pokemon.foto_estatica || pokemon.foto;
        }
        if (!modoSilhueta) item.classList.remove("sem-sombra");
        // Nome, número e tipo não aparecem (nem para leitores de tela) enquanto o modo estiver ligado
        item.setAttribute("aria-label", oculto ? "Pokémon oculto"
            : silhueta ? "Silhueta de um Pokémon oculto"
            : `Ver detalhes de ${pokemon.nome}`);
    }
    aplicarSilhueta();
    controlesCard.set(item, { definirShiny, aplicarSilhueta, chave });

    // Clique no card (fora dos botões) abre os detalhes; no modo silhueta, não (revelaria o nome)
    item.addEventListener("click", (evento) => {
        if (modoSilhueta) return;
        if (!evento.target.closest("button")) abrirDetalhes(pokemon, item);
    });
    item.addEventListener("keydown", (evento) => {
        if (modoSilhueta) return;
        if (evento.target === item && (evento.key === "Enter" || evento.key === " ")) {
            evento.preventDefault();
            abrirDetalhes(pokemon, item);
        }
    });

    return item;
}

// ---------- "Shiny: todos" e modo silhueta (só visual, nada vai para o CSV ou o banco) ----------
const controlesCard = new WeakMap(); // card -> { definirShiny, aplicarSilhueta, chave }
const botaoShinyTodos = document.getElementById("botao-shiny-todos");
const botaoSilhueta = document.getElementById("botao-silhueta");
const barraSilhueta = document.getElementById("barra-silhueta");
const botaoMostrarSilhuetas = document.getElementById("botao-mostrar-silhuetas");
const silhuetasProgresso = document.getElementById("silhuetas-progresso");
let shinyTodos = false;
let modoSilhueta = false;
// Cards já revelados (número + nome). Valem até desligar o modo ou recarregar a página,
// inclusive se o card sair e voltar à grade com outro filtro.
const silhuetasReveladas = new Set();

function marcarAlternador(botao, ligado) {
    botao.setAttribute("aria-pressed", String(ligado));
    botao.classList.toggle("ativo", ligado);
    botao.querySelector(".botao-alternar-estado").textContent = ligado ? "ON" : "OFF";
}

// Só os cards na tela ganham a animação de brilho; os demais trocam na hora (centenas de cards)
function cardNaTela(item) {
    const caixa = item.getBoundingClientRect();
    return caixa.bottom > 0 && caixa.top < window.innerHeight;
}

function alternarShinyTodos() {
    shinyTodos = !shinyTodos;
    marcarAlternador(botaoShinyTodos, shinyTodos);
    botaoShinyTodos.title = shinyTodos ? "Voltar ao sprite normal em todos os cards"
        : "Mostrar o sprite shiny em todos os cards";
    // Desligado: todos voltam ao normal, inclusive os que estavam shiny individualmente
    if (!shinyTodos) cardsShiny.clear();
    for (const item of lista.children) {
        const controle = controlesCard.get(item);
        if (!controle) continue;
        const animar = cardNaTela(item) && !item.classList.contains("card-oculto")
            && !item.classList.contains("card-silhueta");
        controle.definirShiny(shinyTodos, animar);
    }
}

function atualizarBarraSilhueta() {
    barraSilhueta.hidden = !modoSilhueta;
    if (!modoSilhueta) return;
    const cards = lista.children.length;
    const ocultos = lista.querySelectorAll(".card.card-oculto").length;
    silhuetasProgresso.textContent = cards ? `${cards - ocultos} de ${cards} reveladas.` : "";
    botaoMostrarSilhuetas.disabled = ocultos === 0;
}

function alternarModoSilhueta() {
    modoSilhueta = !modoSilhueta;
    marcarAlternador(botaoSilhueta, modoSilhueta);
    // Ao desligar, as silhuetas reveladas também somem: religar começa tudo oculto de novo
    if (!modoSilhueta) silhuetasReveladas.clear();
    for (const item of lista.children) controlesCard.get(item)?.aplicarSilhueta();
    atualizarBarraSilhueta();
}

function revelarSilhueta(item) {
    const controle = controlesCard.get(item);
    if (!controle) return;
    silhuetasReveladas.add(controle.chave);
    controle.aplicarSilhueta();
}

function revelarSilhuetaAleatoria() {
    const ocultos = [...lista.querySelectorAll(".card.card-oculto")];
    if (!ocultos.length) {
        mostrarAviso(lista.children.length
            ? "Todas as silhuetas desta grade já foram reveladas."
            : "Nenhum card na grade para revelar.");
        return;
    }
    const item = ocultos[Math.floor(Math.random() * ocultos.length)];
    revelarSilhueta(item);
    // Destaca o card na posição dele; rola só se estiver fora da tela
    item.classList.remove("silhueta-surgindo");
    void item.offsetWidth;
    item.classList.add("silhueta-surgindo");
    const reduzir = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    item.scrollIntoView({ block: "nearest", behavior: reduzir ? "auto" : "smooth" });
    atualizarBarraSilhueta();
}

function mostrarTodasSilhuetas() {
    for (const item of lista.querySelectorAll(".card.card-oculto")) revelarSilhueta(item);
    atualizarBarraSilhueta();
}

// Tecla "," revela uma silhueta, só fora de campos de texto e com os modais fechados
function focoEmCampo(alvo) {
    return alvo instanceof Element
        && Boolean(alvo.closest("input, textarea, select, [contenteditable]:not([contenteditable='false'])"));
}

document.addEventListener("keydown", (evento) => {
    if (evento.key !== "," || !modoSilhueta) return;
    if (evento.ctrlKey || evento.metaKey || evento.altKey || evento.repeat) return;
    if (focoEmCampo(evento.target) || focoEmCampo(document.activeElement)) return;
    if (!modal.hidden || !modalDetalhes.hidden) return;
    evento.preventDefault();
    revelarSilhuetaAleatoria();
});

botaoShinyTodos.addEventListener("click", alternarShinyTodos);
botaoSilhueta.addEventListener("click", alternarModoSilhueta);
botaoMostrarSilhuetas.addEventListener("click", mostrarTodasSilhuetas);

// ---------- "Ajudar a escrever" (busca) ----------
// Os candidatos vêm da mesma lista do autocomplete do cadastro (sugerir_pokemon, via
// /api/sugestoes): nomes que contêm o que foi digitado ou, num erro de digitação, os
// mais parecidos. Entre eles, vence o de menor distância de Levenshtein.
const botaoAjudarEscrever = document.getElementById("botao-ajudar-escrever");
const dicaEscrita = document.getElementById("dica-escrita");
const dicaEscritaTexto = document.getElementById("dica-escrita-texto");
const dicaEscritaUsar = document.getElementById("dica-escrita-usar");
let nomeSugerido = "";
let consultaEscrita = 0;

// Número mínimo de inserções, remoções e trocas de letra para transformar a em b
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

// Nome mais próximo; no empate, o que já está no catálogo e depois a ordem da lista
function nomeMaisProximo(texto, candidatos) {
    const alvo = chaveNome(texto);
    let melhor = null;
    for (const candidato of candidatos) {
        const distancia = distanciaLevenshtein(alvo, chaveNome(candidato.nome));
        if (!melhor || distancia < melhor.distancia
            || (distancia === melhor.distancia && candidato.cadastrado && !melhor.candidato.cadastrado)) {
            melhor = { candidato, distancia };
        }
    }
    return melhor;
}

function mostrarDicaEscrita(texto, nome = "") {
    nomeSugerido = nome;
    dicaEscritaTexto.innerHTML = texto;
    dicaEscritaUsar.hidden = !nome;
    dicaEscrita.hidden = false;
}

function fecharDicaEscrita() {
    consultaEscrita++; // descarta uma consulta ainda em andamento
    nomeSugerido = "";
    dicaEscrita.hidden = true;
    botaoAjudarEscrever.disabled = false;
}

async function ajudarAEscrever() {
    const texto = campoBusca.value.trim();
    const id = ++consultaEscrita;
    if (!texto) {
        mostrarDicaEscrita("Digite algo na busca para eu sugerir o nome de um Pokémon.");
        campoBusca.focus();
        return;
    }
    if (/^#?\d+$/.test(texto)) {
        mostrarDicaEscrita("Para números, a busca já funciona direto. A ajuda corrige nomes.");
        return;
    }
    if (chaveNome(texto).length < 2) {
        mostrarDicaEscrita("Digite pelo menos 2 letras do nome.");
        return;
    }

    mostrarDicaEscrita("Procurando o nome mais parecido...");
    botaoAjudarEscrever.disabled = true;
    try {
        const chave = texto.toLowerCase();
        let candidatos = cacheSugestoes.get(chave);
        if (!candidatos) {
            const resposta = await fetch("/api/sugestoes?" + new URLSearchParams({ nome: texto }));
            if (!resposta.ok) throw new Error();
            candidatos = await resposta.json();
            cacheSugestoes.set(chave, candidatos);
        }
        if (id !== consultaEscrita) return;

        const melhor = nomeMaisProximo(texto, candidatos);
        if (!melhor) {
            mostrarDicaEscrita(`Nenhum nome de Pokémon parecido com <b>${escapar(texto)}</b>.`);
            return;
        }
        const nome = melhor.candidato.nome;
        const fora = melhor.candidato.cadastrado ? "" : " <small>(ainda não está no catálogo)</small>";
        // Distância 0 compara sem acentos, espaços e hífens: "meowth galar" = "Meowth-Galar"
        const mensagem = melhor.distancia > 0 ? `Você quis dizer <b>${escapar(nome)}</b>?`
            : texto === nome ? `<b>${escapar(nome)}</b> já está escrito certo.`
            : `O nome oficial é <b>${escapar(nome)}</b>.`;
        mostrarDicaEscrita(mensagem + fora, nome);
        dicaEscritaUsar.focus();
    } catch {
        if (id === consultaEscrita) {
            mostrarDicaEscrita("Não foi possível carregar a lista de nomes agora. Tente de novo em instantes.");
        }
    } finally {
        if (id === consultaEscrita) botaoAjudarEscrever.disabled = false;
    }
}

botaoAjudarEscrever.addEventListener("click", ajudarAEscrever);
dicaEscritaUsar.addEventListener("click", () => {
    if (!nomeSugerido) return;
    campoBusca.value = nomeSugerido;
    fecharDicaEscrita();
    campoBusca.focus();
    buscarAgora();
});
document.getElementById("dica-escrita-fechar").addEventListener("click", () => {
    fecharDicaEscrita();
    campoBusca.focus();
});
// Digitar de novo invalida a dica
campoBusca.addEventListener("input", () => {
    if (!dicaEscrita.hidden) fecharDicaEscrita();
});

// Acrescenta uma página de cards de uma vez (um único fragmento no DOM).
// Os sprites usam loading="lazy": só os GIFs próximos da tela são baixados.
function adicionarCards(novos) {
    const exibidos = new Set(pokemons.map(chavePokemon));
    const fragmento = document.createDocumentFragment();
    let indice = 0;

    for (const pokemon of novos) {
        const chave = chavePokemon(pokemon);
        // Um card editado pode mudar de posição na ordem: não repete na próxima página
        if (exibidos.has(chave)) continue;
        exibidos.add(chave);
        pokemons.push(pokemon);
        fragmento.appendChild(criarCard(pokemon, indice++));
    }
    lista.appendChild(fragmento);
}

function atualizarPaginacao(dados) {
    totalPokemons = dados.total;
    proximoInicio = dados.inicio + dados.pokemons.length;
    temMais = dados.tem_mais;
    atualizarContador();
}

function atualizarContador() {
    mensagemVazio.hidden = totalPokemons > 0;
    contador.textContent = totalPokemons === 1
        ? "1 Pokémon encontrado"
        : `${totalPokemons} Pokémon encontrados`;
    // Mesma unidade do total (números nacionais), para não passar de 1025 com as formas regionais
    if (temMais) {
        const exibidos = new Set(pokemons.map((p) => p.numero_pokedex)).size;
        contador.textContent += ` · exibindo ${exibidos}`;
    }
    botaoCarregarMais.hidden = !temMais;
    atualizarBarraSilhueta(); // cards novos começam ocultos no modo silhueta
}

function cardDe(pokemon) {
    const chave = chavePokemon(pokemon);
    return [...lista.children].find((item) => item.dataset.chave === chave);
}

function substituirCard(antigo, novo) {
    const indice = pokemons.findIndex((p) => chavePokemon(p) === chavePokemon(antigo));
    if (indice === -1) return;
    const card = cardDe(antigo);
    pokemons[indice] = novo;
    if (!card) return;
    const novoCard = criarCard(novo, 0);
    card.replaceWith(novoCard);
    // O foco do teclado volta para o card novo ao fechar o formulário
    if (focoAposCadastro === card) focoAposCadastro = novoCard;
    if (focoAposDetalhes === card) focoAposDetalhes = novoCard;
}

// Remove um card da tela sem recarregar as páginas (remoção ou desfavoritar com o filtro ativo)
function retirarCard(pokemon) {
    const indice = pokemons.findIndex((p) => chavePokemon(p) === chavePokemon(pokemon));
    if (indice === -1) return;
    pokemons.splice(indice, 1);
    cardDe(pokemon)?.remove();
    // O total conta números nacionais: outra forma do mesmo número mantém a contagem.
    // A estimativa local é confirmada em seguida pelo back-end (formas em páginas não carregadas).
    if (!pokemons.some((p) => p.numero_pokedex === pokemon.numero_pokedex)) {
        totalPokemons = Math.max(0, totalPokemons - 1);
    }
    proximoInicio = Math.max(0, proximoInicio - 1);
    atualizarContador();
    confirmarTotal();
}

// Consulta só o total (1 card) com os filtros atuais, sem mexer na grade
async function confirmarTotal() {
    const id = consultaLista;
    try {
        const parametros = parametrosLista(0);
        parametros.set("limite", 1);
        const resposta = await fetch("/api/pokemons?" + parametros);
        const dados = await resposta.json();
        if (!resposta.ok || id !== consultaLista) return;
        totalPokemons = dados.total;
        atualizarContador();
    } catch {
        // Sem conexão: fica a estimativa local até a próxima consulta
    }
}

// ---------- Filtros ----------
function redefinirFiltros() {
    campoBusca.value = "";
    tipoSelecionado = "";
    somenteFavoritos = false;
    filtroGeracao.value = "";
    filtroRegiao.value = "";
    carregarPokemons();
}

// ---------- Modal de cadastro ----------
// Abertura/fechamento em forma de livro: o CSS anima as classes "abrindo" e "fechando".
// O fim de cada fase é detectado pelo evento "animationend", com um tempo-limite de
// segurança, para que o modal nunca fique preso (nem dependa de imagens externas).
const TEMPO_ABRIR = 1100;  // ms (abrir-tampa: 1.1s)
const TEMPO_FECHAR = 1100; // ms (fundo-sair: 0.85s + 0.25s)
// A mesma animação serve para o cadastro e para os detalhes: cada modal tem o seu
// fundo (.modal-fundo), o seu aparelho (.pokedex) e a sua capa (.pokedex-capa).
function criarAnimacaoPokedex(fundo, aparelho, aoFechar) {
    const capa = aparelho.querySelector(".pokedex-capa");
    let timer;

    // A capa (Pokédex fechada) cobre a metade esquerda + a dobradiça e gira na borda
    // da tampa direita. As medidas vêm do layout atual, então valem em qualquer largura.
    function posicionarCapa() {
        const esq = aparelho.querySelector(".pokedex-esq");
        const dir = aparelho.querySelector(".pokedex-dir");
        const vertical = getComputedStyle(aparelho).flexDirection === "column";
        const largura = vertical ? esq.offsetWidth : dir.offsetLeft - esq.offsetLeft;
        const altura = dir.offsetTop - esq.offsetTop;
        // Lado a lado, a capa vai do topo ao fim do aparelho (bottom: 0): se o conteúdo
        // crescer durante a animação (ex.: botões de forma chegando), ela acompanha.
        Object.assign(capa.style, {
            left: `${esq.offsetLeft}px`,
            top: `${esq.offsetTop}px`,
            width: `${largura}px`,
            height: vertical ? `${altura}px` : "",
            bottom: vertical ? "" : "0px"
        });
        // Fechada, a Pokédex fica centralizada (no modo empilhado ela já começa no topo)
        const deslizeX = vertical ? 0 : aparelho.offsetWidth / 2 - (esq.offsetLeft + largura / 2);
        aparelho.style.setProperty("--deslize-x", `${Math.round(deslizeX)}px`);
        aparelho.style.setProperty("--deslize-y", "0px");
    }

    function finalizar() {
        clearTimeout(timer);
        fundo.removeEventListener("animationend", aoTerminar);
        if (fundo.classList.contains("fechando")) {
            fundo.classList.remove("fechando");
            fundo.hidden = true;
            document.body.classList.remove("sem-rolagem");
            aoFechar();
        }
        fundo.classList.remove("abrindo");
    }

    function aoTerminar(evento) {
        if (evento.target !== fundo && !fundo.contains(evento.target)) return;
        const fim = fundo.classList.contains("fechando") ? "fundo-sair" : "abrir-tampa";
        if (evento.animationName.startsWith(fim)) finalizar();
    }

    return function animar(classe, tempo) {
        clearTimeout(timer);
        fundo.removeEventListener("animationend", aoTerminar);
        fundo.classList.remove("abrindo", "fechando");
        void fundo.offsetWidth; // reinicia a animação mesmo se a classe for repetida
        fundo.classList.add(classe);
        posicionarCapa(); // medido já com a classe aplicada (layout final da animação)
        fundo.addEventListener("animationend", aoTerminar);
        timer = setTimeout(finalizar, tempo + 150);
    };
}

// Ao fechar o cadastro, o foco volta para o botão de cadastro (ou para o card, se veio dos detalhes)
let focoAposCadastro = null;
const animarModal = criarAnimacaoPokedex(modal, formCadastro, () => {
    const destino = focoAposCadastro && document.contains(focoAposCadastro)
        ? focoAposCadastro
        : document.getElementById("botao-cadastrar");
    focoAposCadastro = null;
    destino.focus();
});

// Garante que o valor salvo apareça no <select>, mesmo que não esteja nas opções fixas
function selecionarValor(select, valor) {
    const texto = valor == null ? "" : String(valor);
    if (texto && ![...select.options].some((opcao) => opcao.value === texto)) {
        criarOpcoes(select, [[texto, texto]]);
    }
    select.value = texto;
}

// Edição: preenche o formulário com os atributos atuais da variação
function preencherFormulario(pokemon) {
    cadNome.value = pokemon.nome;
    cadNumero.value = pokemon.numero_pokedex;
    selecionarValor(cadEstagio, pokemon.estagio_evolucao);
    selecionarValor(cadTipo1, pokemon.tipo1);
    selecionarValor(cadTipo2, pokemon.tipo2 || "");
    selecionarValor(cadGeracao, pokemon.geracao);
    selecionarValor(cadRegiao, pokemon.regiao);
    cadDescricao.value = pokemon.descricao || "";

    // Foto salva pelo número (arte oficial): mantém a opção marcada
    if (pokemon.foto.includes("/official-artwork/")) {
        usarNumero.checked = true;
        alternativa.hidden = false;
        visualizarAlternativa();
    } else {
        mostrarFotoAtual();
    }
    // Confere os atributos salvos com os dados oficiais atuais da PokéAPI
    preencherAutomaticamente();
}

function abrirModal(pokemon = null) {
    formCadastro.reset();
    fecharSugestoes();
    limparSprite();
    pokemonEditando = pokemon;
    limparDadosOficiais();
    formErro.hidden = true;
    clearTimeout(timerNumero);
    buscaNumero++;
    marcarNumero("");
    document.getElementById("modal-titulo").textContent = pokemon ? "Editar Pokémon" : "Cadastrar Pokémon";
    botaoSalvar.textContent = pokemon ? "Salvar alterações" : "Cadastrar";
    if (pokemon) preencherFormulario(pokemon);
    sincronizarTipos();
    atualizarPrevia();
    modal.hidden = false;
    document.body.classList.add("sem-rolagem");
    animarModal("abrindo", TEMPO_ABRIR);
    cadNome.focus({ preventScroll: true });
}

function fecharModal() {
    if (modal.hidden || modal.classList.contains("fechando")) return;
    fecharSugestoes();
    limparSprite();
    clearTimeout(timerNumero);
    buscaNumero++;
    animarModal("fechando", TEMPO_FECHAR);
}

// ---------- Modal de detalhes ----------
// Mostra os atributos salvos e permite ver, só na tela, o sprite shiny e as formas
// Mega / Gigantamax que a PokéAPI informar (buscar_informacoes do jogo.py).
const modalDetalhes = document.getElementById("modal-detalhes");
const pokedexDetalhes = document.getElementById("pokedex-detalhes");
const detalhesTopo = document.getElementById("detalhes-topo");
const detalhesTela = document.getElementById("detalhes-tela");
const detalhesSprite = document.getElementById("detalhes-sprite");
const detalhesStatus = document.getElementById("detalhes-status");
const detalhesNome = document.getElementById("detalhes-nome");
const detalhesForma = document.getElementById("detalhes-forma");
const detalhesSeloShiny = document.getElementById("detalhes-shiny");
const detalhesBotaoShiny = document.getElementById("detalhes-botao-shiny");
const detalhesShinyEstado = document.getElementById("detalhes-shiny-estado");
const detalhesFormas = document.getElementById("detalhes-formas");
const formasBotoes = document.getElementById("formas-botoes");
const formasStatus = document.getElementById("formas-status");
const detDescricao = document.getElementById("det-descricao");

const ROTULOS_FORMAS = { mega: "Mega", megax: "Mega X", megay: "Mega Y", gmax: "Gigantamax" };

let pokemonDetalhes = null;
let formasDetalhes = [];
let formaAtual = null;      // null = forma normal
let shinyDetalhes = false;
let buscaDetalhes = 0;
let focoAposDetalhes = null;
let aposFecharDetalhes = null;

const animarDetalhes = criarAnimacaoPokedex(modalDetalhes, pokedexDetalhes, () => {
    const proximo = aposFecharDetalhes;
    aposFecharDetalhes = null;
    if (proximo) proximo();
    else if (focoAposDetalhes && document.contains(focoAposDetalhes)) focoAposDetalhes.focus();
});

// "charizard-megax" -> "Mega X" (só o texto do botão)
function rotuloForma(forma) {
    return ROTULOS_FORMAS[forma.nome.split("-").pop()] || forma.nome;
}

// ----- Transformação (Mega Evolução / Gigantamax) -----
// 1) "transformando": energia se concentra e o sprite atual vira uma silhueta brilhante;
// 2) "revelando": clarão, as partículas se espalham e o novo sprite surge do brilho.
// Cada troca recebe um número (trocaSprite); trocas antigas são ignoradas, então
// cliques rápidos entre as formas nunca misturam sprites nem deixam efeitos presos.
const DURACAO_CARGA = 750;   // ms (deve acompanhar o CSS da fase "transformando")
const DURACAO_REVELAR = 850; // ms (fase "revelando")
const TOTAL_PARTICULAS = 16;
const particulasTransformacao = document.getElementById("transformacao-particulas");
let trocaSprite = 0;

function esperar(ms) {
    return new Promise((resolver) => setTimeout(resolver, Math.max(0, ms)));
}

// Pré-carrega a primeira imagem que existir (GIF animado e, se faltar, o PNG estático).
// URLs que já falharam (ex.: Gigantamax sem GIF) não são pedidas de novo.
const urlsIndisponiveis = new Set();

function carregarImagem(urls) {
    return new Promise((resolver) => {
        const tentar = (indice) => {
            if (indice >= urls.length) return resolver(null);
            if (!urls[indice] || urlsIndisponiveis.has(urls[indice])) return tentar(indice + 1);
            const imagem = new Image();
            imagem.onload = () => resolver(urls[indice]);
            imagem.onerror = () => {
                urlsIndisponiveis.add(urls[indice]);
                tentar(indice + 1);
            };
            imagem.src = urls[indice];
        };
        tentar(0);
    });
}

// Os efeitos (transformação e brilho do Shiny) nascem no centro real do sprite
function centralizarEfeito() {
    const alvo = detalhesSprite.hidden ? detalhesStatus : detalhesSprite;
    const centro = alvo.offsetTop + alvo.offsetHeight / 2;
    detalhesTela.style.setProperty("--centro-efeito", `${Math.round(centro)}px`);
}

function limparTransformacao() {
    detalhesTela.classList.remove("transformando", "revelando", "energia-mega", "energia-gmax");
    particulasTransformacao.innerHTML = "";
}

function criarParticulas() {
    for (let i = 0; i < TOTAL_PARTICULAS; i++) {
        const angulo = (i / TOTAL_PARTICULAS) * 2 * Math.PI + Math.random() * 0.4;
        const distancia = 80 + Math.random() * 60;
        const particula = document.createElement("i");
        particula.style.setProperty("--x", `${Math.round(Math.cos(angulo) * distancia)}px`);
        particula.style.setProperty("--y", `${Math.round(Math.sin(angulo) * distancia)}px`);
        particula.style.setProperty("--atraso", `${Math.round(Math.random() * 250)}ms`);
        particula.style.setProperty("--tamanho", `${4 + Math.round(Math.random() * 5)}px`);
        particulasTransformacao.appendChild(particula);
    }
}

// Tipos exibidos: os da forma selecionada (temporário) ou os do cadastro
function mostrarTiposDetalhes() {
    const tiposForma = formaAtual && formaAtual.tipos && formaAtual.tipos.length ? formaAtual.tipos : null;
    const [tipo1, tipo2] = tiposForma || [pokemonDetalhes.tipo1, pokemonDetalhes.tipo2];
    let tipos = criarTipo(tipo1);
    if (tipo2) tipos += criarTipo(tipo2);
    document.getElementById("detalhes-tipos").innerHTML = tipos;
    document.getElementById("det-tipo1").textContent = tipo1;
    document.getElementById("det-tipo2").textContent = tipo2 || "Nenhum";
    for (const id of ["det-tipo1", "det-tipo2"]) {
        document.getElementById(id).classList.toggle("tipo-da-forma", Boolean(tiposForma));
    }
}

// Fundo brilhante da tela e selo "Shiny" (na animação Shiny, aplicados no auge do brilho)
function aplicarVisualShiny() {
    detalhesSeloShiny.hidden = !shinyDetalhes;
    detalhesTela.classList.toggle("shiny", shinyDetalhes);
}

function atualizarInfoForma(adiarShiny = false) {
    detalhesNome.textContent = pokemonDetalhes.nome;
    detalhesForma.hidden = !formaAtual;
    detalhesForma.textContent = formaAtual ? rotuloForma(formaAtual) : "";
    detalhesBotaoShiny.setAttribute("aria-pressed", String(shinyDetalhes));
    detalhesShinyEstado.textContent = shinyDetalhes ? "ON" : "OFF";
    if (!adiarShiny) aplicarVisualShiny();
    for (const botao of formasBotoes.children) {
        botao.setAttribute("aria-pressed", String(botao.dataset.forma === (formaAtual ? formaAtual.nome : "")));
    }
    mostrarTiposDetalhes();
}

function exibirSpriteDetalhes(url) {
    detalhesSprite.alt = `${pokemonDetalhes.nome}${formaAtual ? " " + rotuloForma(formaAtual) : ""}${shinyDetalhes ? " shiny" : ""}`;
    detalhesSprite.src = url; // já pré-carregada: aparece sem piscar
    detalhesSprite.hidden = false;
    detalhesStatus.hidden = true;
    definirEstado("ok", detalhesTopo);
}

function mostrarSpriteIndisponivel() {
    detalhesSprite.hidden = true;
    detalhesStatus.hidden = false;
    detalhesStatus.textContent = "Sprite indisponível para esta versão.";
    definirEstado("erro", detalhesTopo);
}

// efeitoShiny: anima a troca normal <-> Shiny (vale para a forma atual: Mega, Gigantamax, regional)
async function mostrarSpriteDetalhes({ transformar = false, ocultar = false, efeitoShiny = false } = {}) {
    const id = ++trocaSprite;
    const origem = formaAtual || pokemonDetalhes;
    const animado = shinyDetalhes ? origem.foto_shiny : origem.foto;
    const estatico = shinyDetalhes ? origem.foto_shiny_estatica : origem.foto_estatica;
    const animarTrocaShiny = efeitoShiny && !transformar && !detalhesSprite.hidden;

    cancelarShiny(detalhesTela); // uma troca nova interrompe a animação Shiny anterior
    atualizarInfoForma(animarTrocaShiny);
    limparTransformacao();
    if (ocultar) {
        detalhesSprite.hidden = true;
        detalhesSprite.removeAttribute("src");
    }
    detalhesStatus.hidden = !detalhesSprite.hidden; // o sprite anterior fica até o novo carregar
    detalhesStatus.textContent = "Carregando imagem...";
    definirEstado("buscando", detalhesTopo);

    if (transformar) {
        centralizarEfeito();
        void detalhesTela.offsetWidth; // reinicia as animações mesmo em cliques seguidos
        detalhesTela.classList.add("transformando",
            formaAtual.nome.endsWith("-gmax") ? "energia-gmax" : "energia-mega");
        criarParticulas();
    }

    const inicio = performance.now();
    const carregando = carregarImagem([animado, estatico]);

    // Shiny: a animação começa na hora e o sprite troca no auge do brilho
    if (animarTrocaShiny) {
        const ativar = shinyDetalhes;
        centralizarEfeito();
        await animarShiny(detalhesTela, detalhesSprite, ativar, carregando, (url) => {
            if (id !== trocaSprite || modalDetalhes.hidden) return;
            aplicarVisualShiny();
            if (!url) {
                mostrarSpriteIndisponivel();
                return;
            }
            exibirSpriteDetalhes(url);
            // "Estouro" de brilhos já existente, agora no auge da transformação
            detalhesTela.classList.remove("estouro");
            void detalhesTela.offsetWidth;
            if (ativar) detalhesTela.classList.add("estouro");
        });
        return;
    }

    const url = await carregando;
    if (id !== trocaSprite || modalDetalhes.hidden) return;

    if (transformar) {
        await esperar(DURACAO_CARGA - (performance.now() - inicio));
        if (id !== trocaSprite || modalDetalhes.hidden) return;
    }

    if (!url) {
        limparTransformacao();
        aplicarVisualShiny();
        mostrarSpriteIndisponivel();
        return;
    }

    exibirSpriteDetalhes(url);

    if (transformar) {
        detalhesTela.classList.add("revelando");
        await esperar(DURACAO_REVELAR);
        if (id === trocaSprite) limparTransformacao();
    }
}

function renderizarFormas() {
    formasBotoes.innerHTML = "";
    // O seletor só aparece quando há Mega Evolução ou Gigantamax
    detalhesFormas.hidden = formasDetalhes.length === 0;
    if (!formasDetalhes.length) return;

    for (const forma of [null, ...formasDetalhes]) {
        const botao = document.createElement("button");
        botao.type = "button";
        botao.className = "forma-botao";
        botao.dataset.forma = forma ? forma.nome : "";
        botao.textContent = forma ? rotuloForma(forma) : "Normal";
        botao.setAttribute("aria-pressed", String(forma === formaAtual));
        botao.addEventListener("click", () => {
            if (formaAtual === forma) return;
            formaAtual = forma;
            // Mega / Gigantamax ganham a animação de transformação; "Normal" só troca o sprite
            mostrarSpriteDetalhes({ transformar: forma !== null });
            atualizarSecoesForma(); // dados de batalha da nova forma
        });
        formasBotoes.appendChild(botao);
    }
}

async function carregarDetalhes(pokemon) {
    const id = ++buscaDetalhes;
    formasStatus.textContent = "Buscando Mega Evoluções e Gigantamax...";
    try {
        const url = `/api/pokemons/${pokemon.numero_pokedex}/detalhes?${parametrosVariacao(pokemon)}`;
        const resposta = await fetch(url);
        const dados = await resposta.json();
        if (id !== buscaDetalhes || modalDetalhes.hidden) return;
        if (!resposta.ok) {
            formasStatus.textContent = dados.erro;
            return;
        }
        detDescricao.textContent = dados.descricao;
        formasDetalhes = dados.formas;
        formasStatus.textContent = dados.formas_disponiveis
            ? ""
            : "Não foi possível consultar as formas na PokéAPI.";
        renderizarFormas();
    } catch {
        if (id === buscaDetalhes) formasStatus.textContent = "Não foi possível conectar ao servidor.";
    }
}

function abrirDetalhes(pokemon, card) {
    pokemonDetalhes = pokemon;
    focoAposDetalhes = card;
    formasDetalhes = [];
    formaAtual = null;
    shinyDetalhes = cardsShiny.has(chavePokemon(pokemon)); // começa como o card está
    renderizarFormas();
    detalhesTela.classList.remove("estouro");

    document.getElementById("detalhes-numero").textContent = formatarNumero(pokemon.numero_pokedex);
    document.getElementById("det-nome").textContent = pokemon.nome;
    document.getElementById("det-numero").textContent = formatarNumero(pokemon.numero_pokedex);
    document.getElementById("det-geracao").textContent = `Geração ${pokemon.geracao}`;
    document.getElementById("det-regiao").textContent = pokemon.regiao;
    document.getElementById("det-estagio").textContent = pokemon.estagio_evolucao;
    document.getElementById("det-favorito").textContent = pokemon.favorito ? "Sim ★" : "Não";
    detDescricao.textContent = pokemon.descricao;
    reiniciarPaginas(); // abre na página 1; as de batalha carregam ao serem abertas

    modalDetalhes.hidden = false;
    mostrarSpriteDetalhes({ ocultar: true });
    document.body.classList.add("sem-rolagem");
    animarDetalhes("abrindo", TEMPO_ABRIR);
    document.getElementById("detalhes-fechar").focus({ preventScroll: true });
    carregarDetalhes(pokemon);
}

function fecharDetalhes(depois = null) {
    if (modalDetalhes.hidden || modalDetalhes.classList.contains("fechando")) return;
    buscaDetalhes++;
    cancelarSecoes(); // ignora respostas de batalha que chegarem depois de fechar
    trocaSprite++; // cancela qualquer transformação em andamento
    limparTransformacao();
    cancelarShiny(detalhesTela);
    aposFecharDetalhes = depois;
    animarDetalhes("fechando", TEMPO_FECHAR);
}

detalhesBotaoShiny.addEventListener("click", () => {
    shinyDetalhes = !shinyDetalhes;
    mostrarSpriteDetalhes({ efeitoShiny: true });
});

// Os detalhes são só para consulta: fecha pelo ×, Esc ou clique fora; editar fica no lápis do card
document.getElementById("detalhes-fechar").addEventListener("click", () => fecharDetalhes());
modalDetalhes.addEventListener("click", (evento) => {
    if (evento.target === modalDetalhes) fecharDetalhes();
});

// ---------- Páginas dos detalhes (setas) e dados de batalha ----------
// O painel direito tem 4 páginas, trocadas pelas setas; o lado esquerdo (sprite, nome,
// número, Shiny) não muda. Cada seção de batalha chama /api/pokemons/<numero>/batalha/<secao>
// (buscar_evolucoes, buscar_efetividade, buscar_golpes, buscar_atributos e buscar_habilidades
// do jogo.py) só quando a página dela é aberta, com o nome do Pokémon e a forma selecionada.
// As consultas à PokéAPI ficam em cache no back-end; aqui a tela só evita repetir o pedido
// enquanto Pokémon, forma e versão não mudam. Nada vai para o CSV, e o Shiny continua só visual.
const SECOES_BATALHA = ["evolucoes", "efetividade", "golpes", "atributos", "habilidades"];
const PAGINAS_DETALHES = [
    { titulo: "Informações", secoes: [] },
    { titulo: "Evolução e efetividade", secoes: ["evolucoes", "efetividade"] },
    { titulo: "Golpes", secoes: ["golpes"] },
    { titulo: "Atributos e habilidades", secoes: ["atributos", "habilidades"] }
];

const telaVerdeDetalhes = document.getElementById("detalhes-tela-verde");
const paginasDetalhes = PAGINAS_DETALHES.map((_, indice) => document.getElementById(`pagina-${indice + 1}`));
const botaoPaginaAnterior = document.getElementById("pagina-anterior");
const botaoPaginaProxima = document.getElementById("pagina-proxima");
const paginaRotulo = document.getElementById("pagina-rotulo");
const pontosPaginas = [...document.querySelectorAll("#paginas-pontos i")];
// Se a página (index.html) for de outra versão (ex.: HTML antigo em cache no servidor),
// a navegação fica desligada e o resto da Pokédex continua funcionando normalmente.
const paginasDisponiveis = Boolean(telaVerdeDetalhes && botaoPaginaAnterior && botaoPaginaProxima)
    && paginasDetalhes.every(Boolean);

// Troca de página digital: a atual se desfaz em pixels e a nova se monta em pixels (ver style.css)
const DURACAO_SAIDA_PAGINA = 260;   // ms (deve acompanhar o CSS)
const DURACAO_ENTRADA_PAGINA = 420; // ms
const CLASSES_VIRADA = ["pagina-sai-proxima", "pagina-sai-anterior", "pagina-entra-proxima", "pagina-entra-anterior"];

const TEXTOS_CARREGANDO = {
    efetividade: "Consultando a efetividade dos tipos...",
    atributos: "Consultando os atributos...",
    golpes: "Consultando os golpes...",
    evolucoes: "Consultando a cadeia evolutiva...",
    habilidades: "Consultando as habilidades..."
};

let paginaAtual = 0;
let trocaPagina = 0;       // número da virada atual (cliques rápidos cancelam a anterior)
let secoesCarregadas = {}; // seção -> chave (Pokémon + forma + versão) do conteúdo exibido
let buscasSecoes = {};     // seção -> número da busca atual (respostas antigas são ignoradas)
let versaoGolpes = "";     // "" = todas as versões (enviada ao back-end como "versao")
let metodoGolpes = "";     // "" = todos os métodos (só filtra o que já veio do back-end)
let textoGolpes = "";      // busca pelo nome do golpe (só filtra o que já veio do back-end)
let dadosGolpes = null;
let buscaGolpe = 0;

function painelSecao(secao) {
    return document.getElementById(`painel-${secao}`);
}

function chaveSecao(secao) {
    const forma = formaAtual ? formaAtual.nome : "";
    return `${chavePokemon(pokemonDetalhes)}|${forma}|${secao === "golpes" ? versaoGolpes : ""}`;
}

function urlBatalha(secao) {
    const parametros = parametrosVariacao(pokemonDetalhes);
    if (formaAtual) parametros.set("forma", formaAtual.nome);
    if (secao === "golpes" && versaoGolpes) parametros.set("versao", versaoGolpes);
    return `/api/pokemons/${pokemonDetalhes.numero_pokedex}/batalha/${secao}?${parametros}`;
}

// Erro de conexão (fetch falhou) ou resposta de erro do back-end viram uma mensagem legível
async function buscarJson(url) {
    let resposta;
    try {
        resposta = await fetch(url);
    } catch {
        throw new Error("Não foi possível conectar ao servidor. Verifique a conexão e tente novamente.");
    }
    let dados = null;
    try {
        dados = await resposta.json();
    } catch {
        // resposta sem JSON (ex.: erro interno do servidor)
    }
    if (!resposta.ok) {
        throw new Error((dados && dados.erro) || `Não foi possível carregar os dados (erro ${resposta.status}).`);
    }
    return dados;
}

function mostrarCarregando(caixa, texto) {
    caixa.setAttribute("aria-busy", "true");
    caixa.innerHTML = `
        <div class="aba-estado" role="status">
            <span class="aba-carregando" aria-hidden="true"><i></i><i></i><i></i></span>
            <p>${escapar(texto)}</p>
        </div>`;
}

function mostrarFalha(caixa, mensagem, tentarDeNovo) {
    caixa.removeAttribute("aria-busy");
    caixa.innerHTML = `
        <div class="aba-estado aba-falha" role="alert">
            <p>${escapar(mensagem)}</p>
            <button type="button" class="forma-botao">Tentar novamente</button>
        </div>`;
    caixa.querySelector("button").addEventListener("click", tentarDeNovo);
}

// "solar-power" -> "Solar Power" (nomes que a PokéAPI devolve)
function formatarSlug(texto) {
    return String(texto).split("-").filter(Boolean)
        .map((parte) => parte.charAt(0).toUpperCase() + parte.slice(1)).join(" ");
}

async function carregarSecao(secao, forcar = false) {
    if (!SECOES_BATALHA.includes(secao) || !pokemonDetalhes || !painelSecao(secao)) return;
    const chave = chaveSecao(secao);
    if (!forcar && secoesCarregadas[secao] === chave) return;

    const id = (buscasSecoes[secao] || 0) + 1;
    buscasSecoes[secao] = id;
    secoesCarregadas[secao] = chave; // já marcada: voltar à página durante o carregamento não repete o pedido
    const painel = painelSecao(secao);
    mostrarCarregando(painel, TEXTOS_CARREGANDO[secao]);

    let dados;
    try {
        dados = await buscarJson(urlBatalha(secao));
    } catch (erro) {
        if (buscasSecoes[secao] !== id) return;
        secoesCarregadas[secao] = null; // ao abrir a página de novo, tenta outra vez
        mostrarFalha(painel, erro.message, () => carregarSecao(secao, true));
        return;
    }
    if (buscasSecoes[secao] !== id) return;

    painel.removeAttribute("aria-busy");
    RENDERIZAR_SECOES[secao](painel, dados);
}

// Carrega (sob demanda) as seções de batalha da página
function carregarPagina(indice) {
    for (const secao of PAGINAS_DETALHES[indice].secoes) carregarSecao(secao);
}

function atualizarIndicadorPagina() {
    if (!paginasDisponiveis) return;
    const total = PAGINAS_DETALHES.length;
    paginaRotulo.textContent = `${paginaAtual + 1}/${total} · ${PAGINAS_DETALHES[paginaAtual].titulo}`;
    pontosPaginas.forEach((ponto, indice) => ponto.classList.toggle("ativo", indice === paginaAtual));
    botaoPaginaAnterior.disabled = paginaAtual === 0;
    botaoPaginaProxima.disabled = paginaAtual === total - 1;
    botaoPaginaAnterior.title = paginaAtual > 0 ? PAGINAS_DETALHES[paginaAtual - 1].titulo : "";
    botaoPaginaProxima.title = paginaAtual < total - 1 ? PAGINAS_DETALHES[paginaAtual + 1].titulo : "";
}

function limparVirada() {
    for (const pagina of paginasDetalhes) pagina.classList.remove(...CLASSES_VIRADA);
    telaVerdeDetalhes.classList.remove("virando");
}

// Mostra uma página sem animação (ao abrir os detalhes)
function exibirPagina(indice) {
    trocaPagina++;
    limparVirada();
    paginaAtual = indice;
    paginasDetalhes.forEach((pagina, i) => (pagina.hidden = i !== indice));
    telaVerdeDetalhes.scrollTop = 0;
    atualizarIndicadorPagina();
    carregarPagina(indice);
}

async function irParaPagina(indice) {
    if (!paginasDisponiveis || indice < 0 || indice >= PAGINAS_DETALHES.length || indice === paginaAtual) return;
    const id = ++trocaPagina;
    const direcao = indice > paginaAtual ? "proxima" : "anterior";
    const saindo = paginasDetalhes.find((pagina) => !pagina.hidden);
    const entrando = paginasDetalhes[indice];

    limparVirada();
    paginaAtual = indice;
    atualizarIndicadorPagina();
    carregarPagina(indice); // a busca começa junto com a animação

    // A camada de pixels cobre a parte visível da tela, mesmo com a página rolada
    telaVerdeDetalhes.style.setProperty("--rolagem", `${telaVerdeDetalhes.scrollTop}px`);
    telaVerdeDetalhes.dataset.direcao = direcao;
    telaVerdeDetalhes.classList.add("virando");
    if (saindo && saindo !== entrando) {
        saindo.classList.add(`pagina-sai-${direcao}`);
        await esperar(DURACAO_SAIDA_PAGINA);
        if (id !== trocaPagina) return;
        saindo.classList.remove(`pagina-sai-${direcao}`);
    }

    paginasDetalhes.forEach((pagina) => (pagina.hidden = pagina !== entrando));
    telaVerdeDetalhes.scrollTop = 0;
    telaVerdeDetalhes.style.setProperty("--rolagem", "0px");
    entrando.classList.add(`pagina-entra-${direcao}`);
    await esperar(DURACAO_ENTRADA_PAGINA);
    if (id === trocaPagina) limparVirada();
}

// Cancela as buscas e a virada em andamento (ao fechar ou trocar de Pokémon)
function cancelarSecoes() {
    for (const secao of SECOES_BATALHA) buscasSecoes[secao] = (buscasSecoes[secao] || 0) + 1;
    buscaGolpe++;
    trocaPagina++;
}

function reiniciarPaginas() {
    cancelarSecoes();
    if (!paginasDisponiveis) return;
    secoesCarregadas = {};
    versaoGolpes = "";
    metodoGolpes = "";
    textoGolpes = "";
    dadosGolpes = null;
    for (const secao of SECOES_BATALHA) {
        painelSecao(secao).removeAttribute("aria-busy");
        painelSecao(secao).innerHTML = "";
    }
    exibirPagina(0);
}

// Nova forma (Normal / Mega / Gigantamax): a página aberta é atualizada na hora;
// as outras, quando forem abertas (a chave inclui a forma).
function atualizarSecoesForma() {
    if (paginasDisponiveis) carregarPagina(paginaAtual);
}

if (paginasDisponiveis) {
    botaoPaginaAnterior.addEventListener("click", () => irParaPagina(paginaAtual - 1));
    botaoPaginaProxima.addEventListener("click", () => irParaPagina(paginaAtual + 1));
    // Setas do teclado também viram a página (fora de campos, onde as setas têm outro uso)
    modalDetalhes.addEventListener("keydown", (evento) => {
        if (evento.key !== "ArrowLeft" && evento.key !== "ArrowRight") return;
        if (modalDetalhes.classList.contains("fechando")) return;
        if (evento.target.closest("input, select, textarea")) return;
        evento.preventDefault();
        irParaPagina(paginaAtual + (evento.key === "ArrowRight" ? 1 : -1));
    });
}

// ----- Efetividade -----
const ROTULOS_MULTIPLICADOR = { 0: "0×", 0.25: "¼×", 0.5: "½×", 1: "1×", 2: "2×", 4: "4×" };

function formatarMultiplicador(valor) {
    return ROTULOS_MULTIPLICADOR[valor] || `${valor}×`;
}

// Classe de intensidade do multiplicador (cor do selo no chip)
function classeMultiplicador(valor) {
    if (valor >= 4) return "mult-4";
    if (valor >= 2) return "mult-2";
    if (valor === 0) return "mult-0";
    if (valor <= 0.25) return "mult-quarto";
    if (valor < 1) return "mult-meio";
    return "mult-1";
}

// Efetividade: mesmas cores vibrantes dos botões de filtro. Texto branco só onde
// o contraste é bom; nos tipos claros o texto fica escuro.
const TIPOS_TEXTO_CLARO = new Set(["agua", "lutador", "veneno", "psiquico", "pedra",
                                   "fantasma", "dragao", "sombrio", "aco"]);

function criarTipoEfetividade(tipo, valor) {
    const chave = normalizar(tipo);
    const fundo = CORES_FILTRO[chave] || "#a4acaf";
    const claro = TIPOS_TEXTO_CLARO.has(chave);
    const texto = claro ? "#fff" : "#1b1b1b";
    const icone = ICONES_TIPOS[chave] || "";
    return `<span class="tipo tipo-efetividade ${classeMultiplicador(valor)}${claro ? " texto-claro" : ""}" style="--tipo-fundo:${fundo};--tipo-texto:${texto};--cor:${fundo}">
        ${icone ? `<svg class="tipo-efetividade-icone" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${icone}</svg>` : ""}
        <span class="tipo-efetividade-nome">${escapar(tipo)}</span><b>${formatarMultiplicador(valor)}</b></span>`;
}

// Ícone e frase curta de cada grupo (pelo nome da classe)
const ICONES_EFETIVIDADE = {
    "grupo-fraquezas": ["!", "Recebe dano aumentado"],
    "grupo-resistencias": ["◆", "Recebe dano reduzido"],
    "grupo-imunidades": ["Ø", "Não recebe dano"],
    "grupo-neutros": ["=", "Recebe dano normal"],
    "grupo-super": ["▲", "Causa dano aumentado"],
    "grupo-pouco": ["▼", "Causa dano reduzido"],
    "grupo-sem-efeito": ["Ø", "Não causa dano"],
};

function criarGrupoEfetividade(titulo, tipos, classe, vazio) {
    const entradas = Object.entries(tipos || {})
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    const [icone, frase] = ICONES_EFETIVIDADE[classe] || ["•", ""];
    return `
        <section class="efetividade-grupo ${classe} ${entradas.length ? "" : "vazio-grupo"}">
            <header class="efetividade-cabecalho">
                <span class="efetividade-icone" aria-hidden="true">${icone}</span>
                <span class="efetividade-titulos">
                    <h4>${escapar(titulo)}</h4>
                    ${frase ? `<small>${escapar(frase)}</small>` : ""}
                </span>
                <span class="efetividade-contador">${entradas.length}</span>
            </header>
            ${entradas.length
                ? `<div class="efetividade-tipos">${entradas.map(([tipo, valor]) => criarTipoEfetividade(tipo, valor)).join("")}</div>`
                : `<p class="aba-vazio">${escapar(vazio)}</p>`}
        </section>`;
}

// Os multiplicadores vêm prontos de calcular_efetividade; aqui eles só são agrupados na tela
function renderizarEfetividade(painel, dados) {
    const { defesa, ataque } = dados;
    const contar = (grupo) => Object.keys(grupo || {}).length;
    const duplas = Object.values(defesa.fraquezas || {}).filter((v) => v >= 4).length;
    let html = `<h3 class="aba-titulo">Ao receber golpes</h3>
        <div class="efetividade-resumo">
            <span class="resumo-fraquezas"><b>${contar(defesa.fraquezas)}</b>fraquezas${duplas ? ` <em>${duplas}× 4×</em>` : ""}</span>
            <span class="resumo-resistencias"><b>${contar(defesa.resistencias)}</b>resistências</span>
            <span class="resumo-imunidades"><b>${contar(defesa.imunidades)}</b>imunidades</span>
        </div>`
        + criarGrupoEfetividade("Fraquezas", defesa.fraquezas, "grupo-fraquezas", "Nenhuma fraqueza.")
        + criarGrupoEfetividade("Resistências", defesa.resistencias, "grupo-resistencias", "Nenhuma resistência.")
        + criarGrupoEfetividade("Imunidades", defesa.imunidades, "grupo-imunidades", "Nenhuma imunidade.")
        + criarGrupoEfetividade("Dano neutro", defesa.neutros, "grupo-neutros", "Nenhum tipo.");

    html += `<h3 class="aba-titulo">Vantagens ofensivas</h3>`;
    for (const [tipo, alvos] of Object.entries(ataque)) {
        const comValor = (condicao) => Object.fromEntries(
            Object.entries(alvos).filter(([, valor]) => condicao(valor)));
        html += `
            <div class="efetividade-ataque">
                <p class="efetividade-origem">Golpes do tipo ${criarTipo(tipo)}</p>
                ${criarGrupoEfetividade("Super efetivo", comValor((v) => v > 1), "grupo-super", "Nenhum tipo.")}
                ${criarGrupoEfetividade("Pouco efetivo", comValor((v) => v > 0 && v < 1), "grupo-pouco", "Nenhum tipo.")}
                ${criarGrupoEfetividade("Sem efeito", comValor((v) => v === 0), "grupo-sem-efeito", "Nenhum tipo.")}
            </div>`;
    }
    painel.innerHTML = html;
}

// ----- Atributos -----
// O JSON chega com as chaves em ordem alfabética: a tela volta à ordem dos jogos
const ORDEM_ATRIBUTOS = ["HP", "Ataque", "Defesa", "Ataque especial", "Defesa especial", "Velocidade"];
const SIGLAS_ATRIBUTOS = {
    "HP": "HP", "Ataque": "ATQ", "Defesa": "DEF",
    "Ataque especial": "A.ESP", "Defesa especial": "D.ESP", "Velocidade": "VEL"
};
const MAXIMO_ATRIBUTO = 255; // maior valor-base possível (escala das barras)
const NIVEIS_ATRIBUTO = {
    "nivel-baixo": "Baixo", "nivel-medio": "Médio", "nivel-alto": "Alto",
    "nivel-otimo": "Ótimo", "nivel-excelente": "Excelente"
};

function nivelAtributo(valor) {
    if (valor < 60) return "nivel-baixo";
    if (valor < 90) return "nivel-medio";
    if (valor < 120) return "nivel-alto";
    if (valor < 150) return "nivel-otimo";
    return "nivel-excelente";
}

// Classificação pelo total dos atributos-base
function classificarTotal(total) {
    if (total < 300) return "Iniciante";
    if (total < 420) return "Mediano";
    if (total < 500) return "Forte";
    if (total < 580) return "Muito forte";
    return "Lendário";
}

// Gráfico em hexágono (radar): escala até o maior atributo (mínimo 150), para a forma ficar legível
function criarRadarAtributos(nomes, valores) {
    const centro = 100, raio = 70;
    const escala = Math.max(150, ...valores);
    const ponto = (indice, fracao) => {
        const angulo = (Math.PI * 2 * indice) / nomes.length - Math.PI / 2;
        return [centro + Math.cos(angulo) * raio * fracao, centro + Math.sin(angulo) * raio * fracao];
    };
    const poligono = (fracao) => nomes.map((_, i) => ponto(i, fracao).map((n) => n.toFixed(1)).join(",")).join(" ");
    const grades = [0.25, 0.5, 0.75, 1].map((f) => `<polygon class="radar-grade${f === 1 ? " radar-borda" : ""}" points="${poligono(f)}"/>`).join("");
    const eixos = nomes.map((_, i) => {
        const [x, y] = ponto(i, 1);
        return `<line class="radar-eixo" x1="${centro}" y1="${centro}" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}"/>`;
    }).join("");
    const forma = valores.map((valor, i) => ponto(i, valor / escala).map((n) => n.toFixed(1)).join(",")).join(" ");
    const pontos = valores.map((valor, i) => {
        const [x, y] = ponto(i, valor / escala);
        return `<rect class="radar-ponto" x="${(x - 3).toFixed(1)}" y="${(y - 3).toFixed(1)}" width="6" height="6"/>`;
    }).join("");
    const rotulos = nomes.map((nome, i) => {
        const [x, y] = ponto(i, 1.24);
        return `<text class="radar-rotulo" x="${x.toFixed(1)}" y="${y.toFixed(1)}">${escapar(SIGLAS_ATRIBUTOS[nome] || nome)}</text>`;
    }).join("");
    return `
        <svg class="atributos-radar" viewBox="0 0 200 200" role="img"
             aria-label="Gráfico dos atributos: ${escapar(nomes.map((n, i) => `${n} ${valores[i]}`).join(", "))}">
            ${grades}${eixos}
            <polygon class="radar-forma" points="${forma}"/>
            ${pontos}${rotulos}
        </svg>`;
}

function renderizarAtributos(painel, dados) {
    const posicao = (nome) => (ORDEM_ATRIBUTOS.includes(nome) ? ORDEM_ATRIBUTOS.indexOf(nome) : ORDEM_ATRIBUTOS.length);
    const nomes = Object.keys(dados.atributos).sort((a, b) => posicao(a) - posicao(b));
    const valores = nomes.map((nome) => dados.atributos[nome]);
    const maior = Math.max(...valores);
    const menor = Math.min(...valores);
    const nomeMaior = nomes[valores.indexOf(maior)];
    const nomeMenor = nomes[valores.indexOf(menor)];

    const cartoes = nomes.map((nome, indice) => {
        const valor = dados.atributos[nome];
        const nivel = nivelAtributo(valor);
        const largura = Math.min(100, (valor / MAXIMO_ATRIBUTO) * 100).toFixed(1);
        const destaque = valor === maior ? `<em class="atributo-marca marca-maior">Maior</em>`
            : valor === menor ? `<em class="atributo-marca marca-menor">Menor</em>` : "";
        return `
            <li class="atributo ${nivel}" style="--i:${indice}">
                <span class="atributo-selo" aria-hidden="true">${escapar(SIGLAS_ATRIBUTOS[nome] || nome.slice(0, 3).toUpperCase())}</span>
                <span class="atributo-textos">
                    <strong class="atributo-nome">${escapar(nome)}${destaque}</strong>
                    <small>${NIVEIS_ATRIBUTO[nivel]}</small>
                </span>
                <span class="atributo-valor">${valor}</span>
                <span class="atributo-barra" role="progressbar" aria-label="${escapar(nome)}"
                      aria-valuemin="0" aria-valuemax="${MAXIMO_ATRIBUTO}" aria-valuenow="${valor}">
                    <i style="--valor:${largura}%"></i>
                </span>
            </li>`;
    }).join("");

    painel.innerHTML = `
        <h3 class="aba-titulo">Atributos base</h3>
        <div class="atributos-resumo">
            ${criarRadarAtributos(nomes, valores)}
            <div class="atributos-total">
                <span class="atributos-rotulo">Total</span>
                <b>${dados.total}</b>
                <span class="atributos-classe">${classificarTotal(dados.total)}</span>
                <dl class="atributos-extremos">
                    <div><dt>▲ Melhor</dt><dd>${escapar(nomeMaior)} <b>${maior}</b></dd></div>
                    <div><dt>▼ Pior</dt><dd>${escapar(nomeMenor)} <b>${menor}</b></dd></div>
                </dl>
            </div>
        </div>
        <ul class="atributos-lista">${cartoes}</ul>
        <p class="atributos-escala">Barras na escala de 0 a ${MAXIMO_ATRIBUTO}, o maior valor-base possível.</p>`;
}

// ----- Golpes -----
const METODOS_GOLPES = { "level-up": "Nível", machine: "MT / DT", egg: "Ovo", tutor: "Tutor" };
const SIGLAS_METODOS = { machine: "MT", egg: "OVO", tutor: "TUT" };
const ICONES_METODOS = { "": "◉", "level-up": "▲", machine: "◘", egg: "◖", tutor: "✎" };

// Escala das barras do detalhe (valores máximos comuns nos jogos)
const MAXIMOS_GOLPE = { poder: 250, precisao: 100, pp: 40 };

// Ícone da categoria: Físico (impacto), Especial (ondas), Status (meio círculo)
const ICONES_CATEGORIAS = {
    fisico: `<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M12 2l2.6 6.2L21 6l-3.4 5.8L22 16l-6.6.4L14 22l-2-5.4L8 22l-1.4-5.6L1 16l4.6-4.2L2 6l6.4 2.2z" fill="currentColor"/></svg>`,
    especial: `<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><circle cx="12" cy="12" r="3.2" fill="currentColor"/><circle cx="12" cy="12" r="7" fill="none" stroke="currentColor" stroke-width="2.2"/><circle cx="12" cy="12" r="10.6" fill="none" stroke="currentColor" stroke-width="1.6" stroke-dasharray="3 3"/></svg>`,
    status: `<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><circle cx="12" cy="12" r="9.5" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M12 2.5a9.5 9.5 0 0 1 0 19z" fill="currentColor"/></svg>`
};
const SETA_GOLPE = `<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><polyline points="6 9 12 15 18 9" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const LUPA_GOLPES = `<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" stroke-width="2.6"/><path d="M15.5 15.5L21 21" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/></svg>`;

function rotuloMetodo(metodo) {
    return METODOS_GOLPES[metodo] || formatarSlug(metodo);
}

// Na PokéAPI, "level-up" com nível 0 indica golpe aprendido ao evoluir
function rotuloAprendizado(entrada) {
    if (entrada.metodo !== "level-up") return rotuloMetodo(entrada.metodo);
    return entrada.nivel ? `Nv. ${entrada.nivel}` : "Ao evoluir";
}

// Entradas do golpe que passam pelo filtro de método (a versão já foi filtrada no back-end)
function aprendizadoFiltrado(golpe) {
    return golpe.aprendizado.filter((entrada) => !metodoGolpes || entrada.metodo === metodoGolpes);
}

// Selo à esquerda de cada golpe: o jeito "principal" de aprender
// (menor nível > ao evoluir > MT > ovo > tutor > outros)
function seloGolpe(entradas) {
    const porNivel = entradas.filter((e) => e.metodo === "level-up");
    const comNivel = porNivel.filter((e) => e.nivel > 0);
    if (comNivel.length) {
        const nivel = Math.min(...comNivel.map((e) => e.nivel));
        return `<span class="golpe-selo metodo-nivel"><small>NV.</small><b>${nivel}</b></span>`;
    }
    if (porNivel.length) return `<span class="golpe-selo metodo-evolucao"><b>EVO</b></span>`;
    const metodo = ["machine", "egg", "tutor"].find((m) => entradas.some((e) => e.metodo === m))
        || entradas[0].metodo;
    const sigla = SIGLAS_METODOS[metodo] || formatarSlug(metodo).slice(0, 3).toUpperCase();
    return `<span class="golpe-selo metodo-${escapar(metodo)}"><b>${escapar(sigla)}</b></span>`;
}

function renderizarGolpes(painel, dados) {
    dadosGolpes = dados;
    const metodos = [...new Set(dados.golpes.flatMap((golpe) => golpe.aprendizado.map((e) => e.metodo)))];
    if (metodoGolpes && !metodos.includes(metodoGolpes)) metodoGolpes = "";

    // Quantos golpes cada método tem (na versão escolhida)
    const contarMetodo = (metodo) => dados.golpes
        .filter((golpe) => !metodo || golpe.aprendizado.some((e) => e.metodo === metodo)).length;

    const opcoesVersao = [["", "Todas as versões"], ...dados.versoes.map((versao) => [versao, formatarSlug(versao)])]
        .map(([valor, texto]) => `<option value="${escapar(valor)}" ${valor === versaoGolpes ? "selected" : ""}>${escapar(texto)}</option>`)
        .join("");
    const botoesMetodo = [["", "Todos"], ...metodos.map((metodo) => [metodo, rotuloMetodo(metodo)])]
        .map(([valor, texto]) => `<button type="button" class="golpes-metodo" data-metodo="${escapar(valor)}"
            aria-pressed="${valor === metodoGolpes}">
                <i aria-hidden="true">${ICONES_METODOS[valor] || "•"}</i>${escapar(texto)}<b>${contarMetodo(valor)}</b>
            </button>`)
        .join("");

    // Mega e Gigantamax usam os golpes da forma base (buscar_golpes informa qual foi usada)
    const formaBase = formaAtual && dados.forma_aprendizado
        && normalizar(dados.forma_aprendizado) !== normalizar(formaAtual.nome)
        ? `<p class="aba-nota">${escapar(rotuloForma(formaAtual))} usa os golpes da forma base (${escapar(formatarSlug(dados.forma_aprendizado))}).</p>`
        : "";

    painel.innerHTML = `
        <h3 class="aba-titulo">Golpes</h3>
        ${formaBase}
        <div class="golpes-painel">
            <div class="golpes-barra">
                <label class="golpes-busca">
                    ${LUPA_GOLPES}
                    <span class="visualmente-oculto">Buscar golpe pelo nome</span>
                    <input type="search" id="golpes-busca" placeholder="Buscar golpe..." autocomplete="off"
                           spellcheck="false" value="${escapar(textoGolpes)}">
                </label>
                <label class="golpes-versao">
                    <span>Versão</span>
                    <select id="golpes-versao">${opcoesVersao}</select>
                </label>
            </div>
            <div class="golpes-metodos" role="group" aria-label="Método de aprendizagem">${botoesMetodo}</div>
        </div>
        <p class="golpes-contador" aria-live="polite"></p>
        <ul class="golpes-lista"></ul>`;

    painel.querySelector("#golpes-versao").addEventListener("change", (evento) => {
        versaoGolpes = evento.target.value;
        carregarSecao("golpes"); // a nova versão é filtrada pelo back-end
    });
    painel.querySelector("#golpes-busca").addEventListener("input", (evento) => {
        textoGolpes = evento.target.value;
        renderizarListaGolpes(painel);
    });
    painel.querySelector(".golpes-metodos").addEventListener("click", (evento) => {
        const botao = evento.target.closest("[data-metodo]");
        if (!botao || botao.dataset.metodo === metodoGolpes) return;
        metodoGolpes = botao.dataset.metodo;
        for (const outro of painel.querySelectorAll("[data-metodo]")) {
            outro.setAttribute("aria-pressed", String(outro === botao));
        }
        renderizarListaGolpes(painel);
    });

    renderizarListaGolpes(painel);
}

function renderizarListaGolpes(painel) {
    buscaGolpe++; // a lista nova descarta o detalhe que estava sendo carregado
    const listaGolpes = painel.querySelector(".golpes-lista");
    const busca = normalizar(textoGolpes.trim()).replace(/[\s-]+/g, "");
    const visiveis = dadosGolpes.golpes
        .map((golpe) => ({ nome: golpe.nome, entradas: aprendizadoFiltrado(golpe) }))
        .filter((golpe) => golpe.entradas.length)
        .filter((golpe) => !busca || normalizar(golpe.nome).replace(/-/g, "").includes(busca));

    // Por nível: na ordem em que são aprendidos; nos demais casos, em ordem alfabética
    const menorNivel = (golpe) => Math.min(...golpe.entradas.map((e) => e.nivel));
    visiveis.sort((a, b) => (metodoGolpes === "level-up" ? menorNivel(a) - menorNivel(b) : 0)
        || a.nome.localeCompare(b.nome));

    painel.querySelector(".golpes-contador").innerHTML = visiveis.length === 1
        ? "<b>1</b> golpe encontrado"
        : `<b>${visiveis.length}</b> golpes encontrados`;

    if (!visiveis.length) {
        listaGolpes.innerHTML = `<li class="golpes-vazio">Nenhum golpe para esse filtro.</li>`;
        return;
    }

    listaGolpes.innerHTML = visiveis.map((golpe, indice) => {
        const resumo = [...new Set(golpe.entradas.map(rotuloAprendizado))].join(" · ");
        return `
            <li class="golpe" style="--i:${Math.min(indice, 14)}">
                <button type="button" class="golpe-botao" data-golpe="${escapar(golpe.nome)}"
                        aria-expanded="false" aria-controls="golpe-detalhe-${indice}">
                    ${seloGolpe(golpe.entradas)}
                    <span class="golpe-textos">
                        <strong>${escapar(formatarSlug(golpe.nome))}</strong>
                        <small class="golpe-aprendizado">${escapar(resumo)}</small>
                    </span>
                    <span class="golpe-seta">${SETA_GOLPE}</span>
                </button>
                <div id="golpe-detalhe-${indice}" class="golpe-detalhe" hidden></div>
            </li>`;
    }).join("");

    listaGolpes.onclick = (evento) => {
        const botao = evento.target.closest(".golpe-botao");
        if (botao) alternarDetalheGolpe(listaGolpes, botao);
    };
}

// Só um golpe aberto por vez; cada abertura consulta /api/golpes/<nome> (buscar_detalhe_golpe)
function alternarDetalheGolpe(listaGolpes, botao) {
    const abrir = botao.getAttribute("aria-expanded") !== "true";
    for (const aberto of listaGolpes.querySelectorAll('.golpe-botao[aria-expanded="true"]')) {
        aberto.setAttribute("aria-expanded", "false");
        aberto.closest(".golpe").classList.remove("aberto");
        document.getElementById(aberto.getAttribute("aria-controls")).hidden = true;
    }
    buscaGolpe++;
    if (!abrir) return;
    botao.setAttribute("aria-expanded", "true");
    botao.closest(".golpe").classList.add("aberto");
    const caixa = document.getElementById(botao.getAttribute("aria-controls"));
    caixa.hidden = false;
    carregarDetalheGolpe(caixa, botao.dataset.golpe);
}

// Medidor do detalhe: rótulo, valor e barra em segmentos (vazia quando o golpe não tem o valor)
function criarMedidorGolpe(rotulo, valor, maximo, sufixo = "") {
    const temValor = valor !== null && valor !== undefined;
    const largura = temValor ? Math.min(100, (valor / maximo) * 100).toFixed(1) : 0;
    return `
        <div class="golpe-medidor ${temValor ? "" : "sem-valor"}">
            <dt>${escapar(rotulo)}</dt>
            <dd>
                <b>${temValor ? escapar(`${valor}${sufixo}`) : "—"}</b>
                <span class="golpe-barra" aria-hidden="true"><i style="--valor:${largura}%"></i></span>
            </dd>
        </div>`;
}

async function carregarDetalheGolpe(caixa, nome) {
    const id = ++buscaGolpe;
    mostrarCarregando(caixa, "Consultando o golpe...");
    let golpe;
    try {
        golpe = await buscarJson(`/api/golpes/${encodeURIComponent(nome)}`);
    } catch (erro) {
        if (id === buscaGolpe) mostrarFalha(caixa, erro.message, () => carregarDetalheGolpe(caixa, nome));
        return;
    }
    if (id !== buscaGolpe) return;

    const categoria = normalizar(golpe.categoria || "");
    caixa.removeAttribute("aria-busy");
    caixa.innerHTML = `
        <div class="golpe-topo">
            ${criarTipo(golpe.tipo)}
            <span class="golpe-categoria categoria-${escapar(categoria)}">
                ${ICONES_CATEGORIAS[categoria] || ""}${escapar(golpe.categoria)}
            </span>
        </div>
        <dl class="golpe-dados">
            ${criarMedidorGolpe("Potência", golpe.poder, MAXIMOS_GOLPE.poder)}
            ${criarMedidorGolpe("Precisão", golpe.precisao, MAXIMOS_GOLPE.precisao, "%")}
            ${criarMedidorGolpe("PP", golpe.pp, MAXIMOS_GOLPE.pp)}
        </dl>
        <p class="golpe-descricao">${escapar(golpe.descricao)}</p>`;
}

// ----- Evoluções -----
// As condições chegam como a PokéAPI informa (evolution_details); aqui viram texto
const GATILHOS_EVOLUCAO = {
    "level-up": "Subir de nível", "use-item": "Usar item", trade: "Troca",
    shed: "Troca de pele", spin: "Girar", "tower-of-darkness": "Torre da Escuridão",
    "tower-of-waters": "Torre das Águas", "three-critical-hits": "Três acertos críticos",
    "take-damage": "Receber dano", "use-move": "Usar golpe", other: "Condição especial"
};
const TIPOS_POKEAPI = {
    normal: "Normal", fire: "Fogo", water: "Água", grass: "Planta", electric: "Elétrico",
    ice: "Gelo", fighting: "Lutador", poison: "Veneno", ground: "Terrestre", flying: "Voador",
    psychic: "Psíquico", bug: "Inseto", rock: "Pedra", ghost: "Fantasma", dragon: "Dragão",
    dark: "Sombrio", steel: "Aço", fairy: "Fada"
};
const PERIODOS = { day: "de dia", night: "à noite", dusk: "ao entardecer" };

function nomeDe(campo) {
    return campo && campo.name ? formatarSlug(campo.name) : "";
}

function descreverCondicao(detalhe) {
    const partes = [];
    const gatilho = detalhe.trigger ? detalhe.trigger.name : "";

    if (gatilho === "level-up" && detalhe.min_level) partes.push(`Nível ${detalhe.min_level}`);
    else if (gatilho === "use-item" && detalhe.item) partes.push(`Usar ${nomeDe(detalhe.item)}`);
    else if (gatilho) partes.push(GATILHOS_EVOLUCAO[gatilho] || formatarSlug(gatilho));

    if (detalhe.held_item) partes.push(`segurando ${nomeDe(detalhe.held_item)}`);
    if (detalhe.known_move) partes.push(`conhecendo ${nomeDe(detalhe.known_move)}`);
    if (detalhe.known_move_type) {
        partes.push(`com golpe do tipo ${TIPOS_POKEAPI[detalhe.known_move_type.name] || nomeDe(detalhe.known_move_type)}`);
    }
    if (detalhe.min_happiness) partes.push(`amizade ${detalhe.min_happiness}+`);
    if (detalhe.min_affection) partes.push(`afeto ${detalhe.min_affection}+`);
    if (detalhe.min_beauty) partes.push(`beleza ${detalhe.min_beauty}+`);
    if (detalhe.time_of_day) partes.push(PERIODOS[detalhe.time_of_day] || detalhe.time_of_day);
    if (detalhe.location) partes.push(`em ${nomeDe(detalhe.location)}`);
    if (detalhe.gender === 1) partes.push("fêmea");
    if (detalhe.gender === 2) partes.push("macho");
    if (detalhe.needs_overworld_rain) partes.push("com chuva");
    if (detalhe.party_species) partes.push(`com ${nomeDe(detalhe.party_species)} na equipe`);
    if (detalhe.party_type) {
        partes.push(`com Pokémon do tipo ${TIPOS_POKEAPI[detalhe.party_type.name] || nomeDe(detalhe.party_type)} na equipe`);
    }
    if (detalhe.relative_physical_stats === 1) partes.push("Ataque > Defesa");
    if (detalhe.relative_physical_stats === -1) partes.push("Ataque < Defesa");
    if (detalhe.relative_physical_stats === 0) partes.push("Ataque = Defesa");
    if (detalhe.trade_species) partes.push(`por ${nomeDe(detalhe.trade_species)}`);
    if (detalhe.turn_upside_down) partes.push("com o console de cabeça para baixo");
    if (detalhe.min_move_count) partes.push(`usando o golpe ${detalhe.min_move_count} vezes`);
    if (detalhe.min_steps) partes.push(`após ${detalhe.min_steps} passos`);
    if (detalhe.min_damage_taken) partes.push(`após receber ${detalhe.min_damage_taken} de dano`);

    return partes.join(", ");
}

// Uma mesma evolução pode ter condições diferentes conforme o jogo: "A ou B"
function descreverCondicoes(condicoes) {
    const textos = [...new Set((condicoes || []).map(descreverCondicao).filter(Boolean))];
    return textos.join(" ou ") || "Condição especial";
}

const SETA_EVOLUCAO = `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path d="M12 4v14M6 12l6 6 6-6" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

function criarNoEvolucao(etapa) {
    const atual = etapa.numero_pokedex === pokemonDetalhes.numero_pokedex;
    const nome = formatarSlug(etapa.nome);
    return `
        <div class="evo-no ${atual ? "atual" : ""}" ${atual ? 'aria-current="true"' : ""}>
            ${atual ? `<span class="evo-selo">Atual</span>` : ""}
            <span class="evo-sprite">
                <img src="${escapar(etapa.foto)}" data-reserva="${escapar(etapa.foto_estatica || "")}" alt="${escapar(nome)}" loading="lazy">
            </span>
            <span class="evo-numero">${formatarNumero(etapa.numero_pokedex)}</span>
            <strong>${escapar(nome)}</strong>
        </div>`;
}

function criarSetaEvolucao(proxima) {
    return `<span class="evo-seta">${SETA_EVOLUCAO}<small>${escapar(descreverCondicoes(proxima.condicoes))}</small></span>`;
}

// Sem ramificações (ex.: Bulbasaur → Ivysaur → Venusaur): os estágios ficam lado a lado
// e quebram linha quando não cabem; cada seta acompanha o Pokémon para o qual aponta.
function linearEvolucao(etapa) {
    return etapa.evolucoes.length === 0
        || (etapa.evolucoes.length === 1 && linearEvolucao(etapa.evolucoes[0]));
}

function criarCadeiaLinear(etapa) {
    let estagios = criarNoEvolucao(etapa);
    let quantidade = 1;
    for (let atual = etapa; atual.evolucoes.length; atual = atual.evolucoes[0]) {
        const proxima = atual.evolucoes[0];
        estagios += `<div class="evo-passo">${criarSetaEvolucao(proxima)}${criarNoEvolucao(proxima)}</div>`;
        quantidade++;
    }
    // 3 estágios: o último fica centralizado embaixo, com a seta descendo na diagonal (CSS)
    return `<div class="evo-ramo evo-linear ${quantidade === 3 ? "evo-linear-3" : ""}">${estagios}</div>`;
}

function criarRamoEvolucao(etapa) {
    const filhos = etapa.evolucoes.map((proxima) => `
        <div class="evo-passo">
            ${criarSetaEvolucao(proxima)}
            ${criarRamoEvolucao(proxima)}
        </div>`).join("");
    return `
        <div class="evo-ramo">
            ${criarNoEvolucao(etapa)}
            ${filhos ? `<div class="evo-filhos ${etapa.evolucoes.length > 3 ? "evo-filhos-muitos" : ""}">${filhos}</div>` : ""}
        </div>`;
}

function renderizarEvolucoes(painel, cadeia) {
    if (!cadeia) {
        painel.innerHTML = `<h3 class="aba-titulo">Cadeia evolutiva</h3><p class="aba-vazio">Este Pokémon não possui cadeia evolutiva.</p>`;
        return;
    }
    painel.innerHTML = `
        <h3 class="aba-titulo">Cadeia evolutiva</h3>
        ${cadeia.evolucoes.length ? "" : `<p class="aba-nota">Este Pokémon não evolui.</p>`}
        <div class="evo-arvore">${linearEvolucao(cadeia) ? criarCadeiaLinear(cadeia) : criarRamoEvolucao(cadeia)}</div>`;

    // Sem GIF animado: tenta o PNG estático; sem nenhum dos dois, mostra "?"
    for (const imagem of painel.querySelectorAll(".evo-sprite img")) {
        imagem.addEventListener("error", () => {
            const reserva = imagem.dataset.reserva;
            if (reserva && imagem.getAttribute("src") !== reserva) {
                imagem.src = reserva;
                return;
            }
            imagem.replaceWith(Object.assign(document.createElement("span"), {
                className: "evo-sem-sprite", textContent: "?"
            }));
        });
    }
}

// ----- Habilidades -----
const ICONE_OCULTA = `<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z" fill="none" stroke="currentColor" stroke-width="2.2"/><circle cx="12" cy="12" r="3" fill="currentColor"/><path d="M4 20L20 4" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>`;

function renderizarHabilidades(painel, habilidades) {
    if (!habilidades.length) {
        painel.innerHTML = `<h3 class="aba-titulo">Habilidades</h3><p class="aba-vazio">Nenhuma habilidade informada.</p>`;
        return;
    }
    const ocultas = habilidades.filter((habilidade) => habilidade.oculta).length;
    const normais = habilidades.length - ocultas;
    let posicao = 0;
    const cartoes = habilidades.map((habilidade, indice) => {
        const oculta = habilidade.oculta;
        if (!oculta) posicao++;
        return `
            <li class="habilidade ${oculta ? "oculta" : ""}" style="--i:${indice}">
                <span class="habilidade-slot" aria-hidden="true">${oculta ? ICONE_OCULTA : posicao}</span>
                <span class="habilidade-textos">
                    <small>${oculta ? "Habilidade oculta" : `Habilidade ${posicao}`}</small>
                    <strong>${escapar(formatarSlug(habilidade.nome))}</strong>
                </span>
            </li>`;
    }).join("");

    painel.innerHTML = `
        <h3 class="aba-titulo">Habilidades</h3>
        <p class="habilidades-contagem">
            <span><b>${normais}</b>${normais === 1 ? "normal" : "normais"}</span>
            <span class="contagem-oculta"><b>${ocultas}</b>${ocultas === 1 ? "oculta" : "ocultas"}</span>
        </p>
        <ul class="habilidades-lista">${cartoes}</ul>
        ${ocultas ? `<p class="habilidades-dica"><b aria-hidden="true">i</b>
            A habilidade oculta é rara: só aparece em Pokémon obtidos de formas especiais
            (eventos, reides ou usando um Patch de Habilidade).</p>` : ""}`;
}

const RENDERIZAR_SECOES = {
    efetividade: renderizarEfetividade,
    atributos: renderizarAtributos,
    golpes: renderizarGolpes,
    evolucoes: renderizarEvolucoes,
    habilidades: renderizarHabilidades
};

// ---------- Inicialização ----------
const opcoesTipos = TIPOS.map((tipo) => [tipo, tipo]);
const opcoesGeracoes = Object.keys(REGIOES).map((geracao) => [geracao, `Geração ${geracao}`]);
const opcoesRegioes = Object.entries(REGIOES).flatMap(([geracao, regiao]) =>
    [regiao, ...(REGIOES_EXTRAS[geracao] || [])].map((nome) => [nome, nome]));

criarAtalhosTipos();
criarOpcoes(filtroGeracao, opcoesGeracoes);
criarOpcoes(filtroRegiao, opcoesRegioes);
criarOpcoes(document.getElementById("cad-tipo1"), opcoesTipos);
criarOpcoes(document.getElementById("cad-tipo2"), opcoesTipos);
criarOpcoes(document.getElementById("cad-geracao"), opcoesGeracoes);
criarOpcoes(document.getElementById("cad-regiao"), opcoesRegioes);

// Detalhes mostrados nas listas dos dropdowns
for (const opcao of filtroGeracao.options) {
    if (!opcao.value) continue;
    opcao.dataset.detalhe = `Região de ${REGIOES[opcao.value]}`;
    opcao.dataset.curto = `${opcao.value}ª · ${REGIOES[opcao.value]}`;
}
for (const opcao of filtroRegiao.options) {
    if (!opcao.value) continue;
    const geracao = Object.keys(REGIOES).find((g) =>
        REGIOES[g] === opcao.value || (REGIOES_EXTRAS[g] || []).includes(opcao.value));
    opcao.dataset.detalhe = `${geracao}ª geração`;
}
document.querySelectorAll(".dropdown").forEach(criarDropdown);

// Debounce: a busca no catálogo inteiro só é enviada após uma pausa na digitação
let esperaDigitacao;
function buscarAgora() {
    clearTimeout(esperaDigitacao);
    carregarPokemons();
}
campoBusca.addEventListener("input", () => {
    botaoLimparBusca.hidden = !campoBusca.value;
    clearTimeout(esperaDigitacao);
    esperaDigitacao = setTimeout(carregarPokemons, 300);
});
campoBusca.addEventListener("keydown", (evento) => {
    if (evento.key === "Enter") buscarAgora();
});

document.getElementById("botao-buscar").addEventListener("click", buscarAgora);
botaoRedefinir.addEventListener("click", redefinirFiltros);
filtroRegiao.addEventListener("change", carregarPokemons);
filtroGeracao.addEventListener("change", carregarPokemons);
document.getElementById("botao-topo").addEventListener("click", () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
});
document.getElementById("botao-cadastrar").addEventListener("click", () => abrirModal());
document.getElementById("botao-fechar").addEventListener("click", fecharModal);
document.getElementById("botao-cancelar").addEventListener("click", fecharModal);
seletorOrdem.addEventListener("change", carregarPokemons);
botaoCarregarMais.addEventListener("click", carregarMais);
formCadastro.addEventListener("submit", cadastrarPokemon);

modal.addEventListener("click", (evento) => {
    if (evento.target === modal) fecharModal();
});
document.addEventListener("keydown", (evento) => {
    if (evento.key !== "Escape") return;
    if (!modal.hidden) fecharModal();
    else if (!modalDetalhes.hidden) fecharDetalhes();
});

carregarPokemons();
