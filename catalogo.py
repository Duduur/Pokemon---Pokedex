import csv
from jogo import Jogo, buscar_foto, normalizar_nome


class Catalogo:
    def __init__(self):
        self.pokemons = []
        self.favoritos = []

    @staticmethod
    def _normalizar(texto):
        return texto.strip().lower()

    # O número e o nome identificam a espécie e a forma regional.  

    def verificar_duplicidade(self, pokemon):
        if not isinstance(pokemon, Jogo):
            raise TypeError("É necessário informar um objeto da classe Jogo.")

        for cadastrado in self.pokemons:
            if (cadastrado.numero_pokedex == pokemon.numero_pokedex and normalizar_nome(cadastrado.nome) == normalizar_nome(pokemon.nome)):
                return True
        return False

    def adicionar_pokemon(self, pokemon):
        if not isinstance(pokemon, Jogo):
            raise TypeError("É necessário informar um objeto da classe Jogo.")

        if self.verificar_duplicidade(pokemon):
            print("Cadastro não realizado: Pokémon duplicado!")
            return False

        self.pokemons.append(pokemon)
        print(f"O Pokémon {pokemon.nome} foi adicionado ao catálogo!")
        return True

    def remover_pokemon(self, pokemon):
        if pokemon not in self.pokemons:
            return False

        if pokemon in self.favoritos:
            self.favoritos.remove(pokemon)

        self.pokemons.remove(pokemon)
        return True
    
    def atualizar_pokemon(self, pokemon, novo_pokemon):
        if not isinstance(novo_pokemon, Jogo):
            raise TypeError("É necessário informar um objeto da classe Jogo.")

        if pokemon not in self.pokemons:
            return False

        for cadastrado in self.pokemons:
            if cadastrado is not pokemon:
                if (cadastrado.numero_pokedex == novo_pokemon.numero_pokedex and
                    normalizar_nome(cadastrado.nome) == normalizar_nome(novo_pokemon.nome)):
                    return False

        indice = self.pokemons.index(pokemon)
        self.pokemons[indice] = novo_pokemon

        if pokemon in self.favoritos:
            self.favoritos.remove(pokemon)
            self.favoritos.append(novo_pokemon)

        return True

    def favoritar_pokemon(self, pokemon):
        if pokemon not in self.pokemons or pokemon in self.favoritos:
            return False

        self.favoritos.append(pokemon)
        return True

    def desfavoritar_pokemon(self, pokemon):
        if pokemon not in self.favoritos:
            return False

        self.favoritos.remove(pokemon)
        return True

    def listar_pokemons(self):
        for pokemon in self.pokemons:
            print(pokemon)

    #Aqui ele vai trazer o Pokemon especifico daquele numero
    def buscar_por_numero(self, numero, nome):
        for pokemon in self.pokemons:
            if (pokemon.numero_pokedex == numero and
                normalizar_nome(pokemon.nome) == normalizar_nome(nome)):
                return pokemon
        return None
     # Aqui ele vai trazer as variações do pokemon daquele numero 
    def filtrar_por_numero(self, numero):
        return [pokemon for pokemon in self.pokemons
            if pokemon.numero_pokedex == numero]

    def filtrar_por_nome(self, termo):
        termo = self._normalizar(termo)

        return [pokemon for pokemon in self.pokemons
                if termo in self._normalizar(pokemon.nome)]

    def filtrar_por_tipo(self, termo):
        termo = self._normalizar(termo)

        return [pokemon for pokemon in self.pokemons
                if termo == self._normalizar(pokemon.tipo1) or
                (pokemon.tipo2 is not None and
                 termo == self._normalizar(pokemon.tipo2))]

    def filtrar_por_regiao(self, termo):
        termo = self._normalizar(termo)

        return [pokemon for pokemon in self.pokemons
                if termo == self._normalizar(pokemon.regiao)]

    def filtrar_por_geracao(self, termo):
        termo = int(termo)
    
        return [pokemon for pokemon in self.pokemons
                if termo == pokemon.geracao]

    def exportar_csv(self, caminho):
        with open(caminho, "w", encoding="utf-8", newline="") as arquivo:
            escrever = csv.writer(arquivo)
            cabecalho = ["nome", "tipo1", "tipo2", "foto",
                         "numero_pokedex", "estagio_evolucao", "geracao","regiao", "favorito", "descricao"]
            escrever.writerow(cabecalho)

            for pokemon in self.pokemons:
                if pokemon in self.favoritos:
                    favorito = 1
                else:
                    favorito = 0

                dados = [pokemon.nome, pokemon.tipo1, pokemon.tipo2, pokemon.foto, pokemon.numero_pokedex,
                         pokemon.estagio_evolucao,
                         pokemon.geracao, pokemon.regiao ,favorito, pokemon.descricao]
                escrever.writerow(dados)

    def importar_csv(self, caminho):
        with open(caminho, "r", encoding="utf-8", newline="") as arquivo:
            ler = csv.DictReader(arquivo)

            for linha in ler:
                nome = linha["nome"]
                tipo1 = linha["tipo1"]
                tipo2 = linha["tipo2"] or None
                foto = linha["foto"]
                numero_pokedex = int(linha["numero_pokedex"])
                estagio_evolucao = int(linha["estagio_evolucao"])
                geracao = int(linha["geracao"])
                regiao = linha["regiao"]
                favorito = int(linha.get("favorito", "0"))
                descricao = linha.get("descricao") or "Descrição não disponível."
                # Shiny agora é apenas visual. Recupera o sprite normal de CSVs antigos.
                if "shiny" in linha:
                    foto = buscar_foto(nome)

                pokemon = Jogo(nome, tipo1, tipo2, geracao, foto,
                               numero_pokedex, estagio_evolucao, regiao, descricao)
                existente = self.buscar_por_numero(numero_pokedex, nome)
                if existente is None:
                    # Sem o print de adicionar_pokemon: o site lê o CSV a cada requisição, e um
                    # print por Pokémon deixava tudo lento (e quebrava em terminais sem UTF-8, no "♀")
                    self.pokemons.append(pokemon)
                    existente = pokemon

                if favorito == 1:
                    self.favoritar_pokemon(existente)
