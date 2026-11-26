"""
AutoPost WebApp - Cliente da API oficial do Instagram (Graph API da Meta)

Publica uma foto num perfil Instagram Profissional (Comercial/Criador)
vinculado a uma Pagina do Facebook. O fluxo oficial tem 2 (as vezes 3) passos:

1. Cria um "container" de midia apontando para a URL PUBLICA da foto + legenda
2. (opcional) Verifica se o container terminou de processar
3. Publica o container

Requisitos que ficam por conta de quem configura (nao do codigo):
- Conta Instagram Profissional vinculada a uma Pagina do Facebook
- App da Meta com a permissao instagram_content_publish
- Um token de acesso valido (de preferencia de longa duracao, ~60 dias)
- A foto acessivel numa URL publica HTTPS (o servidor do Instagram a busca)

Limitacoes conhecidas da API de publicacao (v1 desta integracao):
- Marcar localizacao e marcar pessoas NAO sao suportados de forma simples
  pela API; por isso a localizacao/pessoas ficam guardadas no post mas nao
  vao para o Instagram automaticamente. As hashtags entram junto da legenda.
"""

import time
import requests

GRAPH_VERSION = "v21.0"
GRAPH_BASE = f"https://graph.facebook.com/{GRAPH_VERSION}"


class InstagramError(Exception):
    """Erro tratado da API do Instagram, com mensagem amigavel em PT-BR."""
    pass


def _post(url, params, timeout=30):
    try:
        resp = requests.post(url, data=params, timeout=timeout)
    except requests.RequestException as e:
        raise InstagramError(f"Sem conexao com o Instagram: {e}")
    return _parse(resp)


def _get(url, params, timeout=30):
    try:
        resp = requests.get(url, params=params, timeout=timeout)
    except requests.RequestException as e:
        raise InstagramError(f"Sem conexao com o Instagram: {e}")
    return _parse(resp)


def _parse(resp):
    try:
        data = resp.json()
    except ValueError:
        raise InstagramError(f"Resposta inesperada do Instagram (HTTP {resp.status_code}).")

    if isinstance(data, dict) and data.get("error"):
        err = data["error"]
        msg = err.get("error_user_msg") or err.get("message") or "Erro desconhecido"
        raise InstagramError(f"Instagram: {msg}")

    if resp.status_code >= 400:
        raise InstagramError(f"Instagram retornou erro HTTP {resp.status_code}.")

    return data


def build_caption(caption, hashtags):
    """Junta legenda + hashtags no formato de um post do Instagram."""
    caption = (caption or "").strip()
    tags = [t if t.startswith("#") else "#" + t for t in (hashtags or []) if t]
    if tags:
        return (caption + "\n\n" + " ".join(tags)).strip()
    return caption


def get_account_info(ig_user_id, access_token):
    """Valida o token e devolve dados basicos da conta (username, nome).

    Usado na tela de configuracao para confirmar que a conexao funciona
    antes de salvar as credenciais.
    """
    data = _get(
        f"{GRAPH_BASE}/{ig_user_id}",
        {"fields": "username,name,profile_picture_url", "access_token": access_token},
    )
    return {
        "id": str(data.get("id", ig_user_id)),
        "username": data.get("username", ""),
        "name": data.get("name", ""),
        "profile_picture_url": data.get("profile_picture_url", ""),
    }


def publish_photo(ig_user_id, access_token, image_url, caption, poll_seconds=25):
    """Publica uma foto e devolve o id da midia publicada no Instagram.

    Levanta InstagramError com mensagem clara em qualquer falha.
    """
    if not ig_user_id or not access_token:
        raise InstagramError("Conta do Instagram nao configurada.")
    if not image_url or not image_url.startswith("http"):
        raise InstagramError(
            "A foto precisa estar num link publico (https). "
            "Isso so funciona com o app publicado na internet."
        )

    # 1. Cria o container
    container = _post(
        f"{GRAPH_BASE}/{ig_user_id}/media",
        {"image_url": image_url, "caption": caption or "", "access_token": access_token},
    )
    creation_id = container.get("id")
    if not creation_id:
        raise InstagramError("O Instagram nao retornou o id do container de midia.")

    # 2. Aguarda o container terminar de processar (a busca da imagem e async)
    deadline = time.time() + poll_seconds
    while time.time() < deadline:
        status = _get(
            f"{GRAPH_BASE}/{creation_id}",
            {"fields": "status_code,status", "access_token": access_token},
        )
        code = status.get("status_code")
        if code == "FINISHED":
            break
        if code == "ERROR":
            raise InstagramError(f"O Instagram rejeitou a imagem: {status.get('status', 'erro')}.")
        time.sleep(2)

    # 3. Publica
    published = _post(
        f"{GRAPH_BASE}/{ig_user_id}/media_publish",
        {"creation_id": creation_id, "access_token": access_token},
    )
    media_id = published.get("id")
    if not media_id:
        raise InstagramError("O Instagram nao confirmou a publicacao (sem id de midia).")

    return media_id


def publish_story(ig_user_id, access_token, image_url, poll_seconds=25):
    """Publica um Story (imagem) e devolve o id da midia publicada."""
    if not ig_user_id or not access_token:
        raise InstagramError("Conta do Instagram nao configurada.")
    if not image_url or not image_url.startswith("http"):
        raise InstagramError("A foto precisa estar num link publico (https).")

    container = _post(
        f"{GRAPH_BASE}/{ig_user_id}/media",
        {"image_url": image_url, "media_type": "STORIES", "access_token": access_token},
    )
    creation_id = container.get("id")
    if not creation_id:
        raise InstagramError("O Instagram nao retornou o id do container de story.")

    deadline = time.time() + poll_seconds
    while time.time() < deadline:
        status = _get(
            f"{GRAPH_BASE}/{creation_id}",
            {"fields": "status_code,status", "access_token": access_token},
        )
        code = status.get("status_code")
        if code == "FINISHED":
            break
        if code == "ERROR":
            raise InstagramError(f"O Instagram rejeitou o story: {status.get('status', 'erro')}.")
        time.sleep(2)

    published = _post(
        f"{GRAPH_BASE}/{ig_user_id}/media_publish",
        {"creation_id": creation_id, "access_token": access_token},
    )
    media_id = published.get("id")
    if not media_id:
        raise InstagramError("O Instagram nao confirmou a publicacao do story.")

    return media_id


def publish_video(ig_user_id, access_token, video_url, caption, poll_seconds=180):
    """Publica um video no feed e devolve o id da midia publicada.

    O processamento de video no Instagram demora bem mais que o de foto -
    por isso o poll_seconds padrao e maior que o de publish_photo.
    """
    if not ig_user_id or not access_token:
        raise InstagramError("Conta do Instagram nao configurada.")
    if not video_url or not video_url.startswith("http"):
        raise InstagramError(
            "O video precisa estar num link publico (https). "
            "Isso so funciona com o app publicado na internet."
        )

    container = _post(
        f"{GRAPH_BASE}/{ig_user_id}/media",
        {"video_url": video_url, "media_type": "VIDEO", "caption": caption or "", "access_token": access_token},
    )
    creation_id = container.get("id")
    if not creation_id:
        raise InstagramError("O Instagram nao retornou o id do container de video.")

    deadline = time.time() + poll_seconds
    while time.time() < deadline:
        status = _get(
            f"{GRAPH_BASE}/{creation_id}",
            {"fields": "status_code,status", "access_token": access_token},
        )
        code = status.get("status_code")
        if code == "FINISHED":
            break
        if code == "ERROR":
            raise InstagramError(f"O Instagram rejeitou o video: {status.get('status', 'erro')}.")
        time.sleep(3)

    published = _post(
        f"{GRAPH_BASE}/{ig_user_id}/media_publish",
        {"creation_id": creation_id, "access_token": access_token},
    )
    media_id = published.get("id")
    if not media_id:
        raise InstagramError("O Instagram nao confirmou a publicacao do video.")

    return media_id


def publish_video_story(ig_user_id, access_token, video_url, poll_seconds=180):
    """Publica um Story em video e devolve o id da midia publicada."""
    if not ig_user_id or not access_token:
        raise InstagramError("Conta do Instagram nao configurada.")
    if not video_url or not video_url.startswith("http"):
        raise InstagramError("O video precisa estar num link publico (https).")

    container = _post(
        f"{GRAPH_BASE}/{ig_user_id}/media",
        {"video_url": video_url, "media_type": "STORIES", "access_token": access_token},
    )
    creation_id = container.get("id")
    if not creation_id:
        raise InstagramError("O Instagram nao retornou o id do container de story em video.")

    deadline = time.time() + poll_seconds
    while time.time() < deadline:
        status = _get(
            f"{GRAPH_BASE}/{creation_id}",
            {"fields": "status_code,status", "access_token": access_token},
        )
        code = status.get("status_code")
        if code == "FINISHED":
            break
        if code == "ERROR":
            raise InstagramError(f"O Instagram rejeitou o story em video: {status.get('status', 'erro')}.")
        time.sleep(3)

    published = _post(
        f"{GRAPH_BASE}/{ig_user_id}/media_publish",
        {"creation_id": creation_id, "access_token": access_token},
    )
    media_id = published.get("id")
    if not media_id:
        raise InstagramError("O Instagram nao confirmou a publicacao do story em video.")

    return media_id


def publish_carousel(ig_user_id, access_token, image_urls, caption, alt_texts=None, poll_seconds=25):
    """Publica um carrossel (2 a 10 fotos) e devolve o id da midia publicada.

    `alt_texts`, se informado, deve ter o mesmo tamanho de `image_urls` -
    cada item vira o texto alternativo (acessibilidade) daquela foto
    especifica. So pode ser definido na CRIACAO do container - o Instagram
    nao permite editar o alt text de fotos de um carrossel ja publicado
    via API (so manualmente, foto a foto, dentro do proprio app).
    """
    if not ig_user_id or not access_token:
        raise InstagramError("Conta do Instagram nao configurada.")
    if not image_urls or len(image_urls) < 2:
        raise InstagramError("Carrossel precisa de pelo menos 2 fotos.")
    for url in image_urls:
        if not url or not url.startswith("http"):
            raise InstagramError("Todas as fotos do carrossel precisam estar num link publico (https).")

    # 1. Cria um container filho por foto (is_carousel_item)
    child_ids = []
    enviados = []
    for i, url in enumerate(image_urls):
        params = {"image_url": url, "is_carousel_item": "true", "access_token": access_token}
        enviado = alt_texts[i][:1000] if alt_texts and i < len(alt_texts) and alt_texts[i] else None
        if enviado:
            params["alt_text"] = enviado
        child = _post(f"{GRAPH_BASE}/{ig_user_id}/media", params)
        child_id = child.get("id")
        if not child_id:
            raise InstagramError("O Instagram nao retornou o id de uma das fotos do carrossel.")
        child_ids.append(child_id)
        enviados.append(enviado)

    # 2. Aguarda cada filho terminar de processar
    for child_id in child_ids:
        deadline = time.time() + poll_seconds
        while time.time() < deadline:
            status = _get(
                f"{GRAPH_BASE}/{child_id}",
                {"fields": "status_code,status", "access_token": access_token},
            )
            code = status.get("status_code")
            if code == "FINISHED":
                break
            if code == "ERROR":
                raise InstagramError(f"O Instagram rejeitou uma foto do carrossel: {status.get('status', 'erro')}.")
            time.sleep(2)

    # 3. Cria o container "pai" do carrossel
    container = _post(
        f"{GRAPH_BASE}/{ig_user_id}/media",
        {
            "media_type": "CAROUSEL",
            "caption": caption or "",
            "children": ",".join(child_ids),
            "access_token": access_token,
        },
    )
    creation_id = container.get("id")
    if not creation_id:
        raise InstagramError("O Instagram nao retornou o id do container do carrossel.")

    # 3b. Aguarda o CONTAINER DO CARROSSEL (o pai) ficar pronto - esperar so
    # os filhos nao e suficiente, o pai tem seu proprio processamento depois
    # de agrupar as fotos, e publicar antes disso da erro "midia nao esta
    # pronta para ser publicada".
    deadline = time.time() + poll_seconds
    while time.time() < deadline:
        status = _get(
            f"{GRAPH_BASE}/{creation_id}",
            {"fields": "status_code,status", "access_token": access_token},
        )
        code = status.get("status_code")
        if code == "FINISHED":
            break
        if code == "ERROR":
            raise InstagramError(f"O Instagram rejeitou o carrossel: {status.get('status', 'erro')}.")
        time.sleep(2)

    # 4. Publica
    published = _post(
        f"{GRAPH_BASE}/{ig_user_id}/media_publish",
        {"creation_id": creation_id, "access_token": access_token},
    )
    media_id = published.get("id")
    if not media_id:
        raise InstagramError("O Instagram nao confirmou a publicacao do carrossel.")

    # Nao da pra conferir o alt_text de volta via GET - testado com o
    # container em criacao E depois de publicado, a API da Meta devolve
    # "(#100) Tried accessing nonexisting field (alt_text)" nos dois casos
    # pros filhos de carrossel. E um campo so-escrita nesse endpoint; a
    # unica forma confiavel de conferir e manualmente, pelo proprio
    # Instagram (editar post -> editar cada foto -> Editar Texto
    # Alternativo mostra o valor gravado de verdade).
    diagnostico_alt_text = [
        {"foto": i, "enviado": t, "nota": "enviado na criacao - Meta nao permite conferir via API, so manualmente no app"}
        for i, t in enumerate(enviados) if t
    ]

    return media_id, diagnostico_alt_text


def exchange_long_lived_token(app_id, app_secret, short_token):
    """Troca um token de curta duracao por um de longa duracao (~60 dias).

    Opcional - util quando o usuario cola um token curto do Explorer da Meta.
    Retorna (novo_token, expires_in_seconds | None).
    """
    data = _get(
        f"{GRAPH_BASE}/oauth/access_token",
        {
            "grant_type": "fb_exchange_token",
            "client_id": app_id,
            "client_secret": app_secret,
            "fb_exchange_token": short_token,
        },
    )
    return data.get("access_token", short_token), data.get("expires_in")


def refresh_long_lived_token(app_id, app_secret, current_token):
    """Renova um token de longa duracao por mais ~60 dias.

    A API da Meta permite renovar tokens de longa duracao que ainda nao
    expiraram. O token precisa ter pelo menos 24h de vida restante.
    Retorna (novo_token, expires_in_seconds | None).
    """
    data = _get(
        f"{GRAPH_BASE}/oauth/access_token",
        {
            "grant_type": "fb_exchange_token",
            "client_id": app_id,
            "client_secret": app_secret,
            "fb_exchange_token": current_token,
        },
    )
    return data.get("access_token", current_token), data.get("expires_in")
