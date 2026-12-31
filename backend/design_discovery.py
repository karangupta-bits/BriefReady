import ipaddress

import socket

from urllib.parse import urlparse



from ddgs import DDGS

import requests





STYLE_QUERIES = {

    "minimal": "minimal clean fashion ecommerce website design",

    "streetwear": "bold streetwear fashion ecommerce website design",

    "soft": "soft pastel fashion ecommerce website design",

    "editorial": "editorial luxury fashion ecommerce website design",

}





def is_public_url(url: str) -> bool:

    try:

        parsed = urlparse(url)



        if parsed.scheme not in ("http", "https"):

            return False



        if not parsed.hostname:

            return False



        hostname = parsed.hostname



        if hostname.lower() == "localhost":

            return False



        addresses = socket.getaddrinfo(

            hostname, None, type=socket.SOCK_STREAM

        )



        for address in addresses:

            ip = ipaddress.ip_address(address[4][0])



            if not ip.is_global:

                return False



        return True



    except Exception:

        return False





def search_design_websites(style: str, query: str = "", limit: int = 6):

    style = style.lower().strip()



    if style not in STYLE_QUERIES:

        raise ValueError("Unsupported design style.")



    search_query = query.strip() or STYLE_QUERIES[style]



    results = []



    search_queries = [search_query]



    # If the custom search returns nothing, retry with the selected style.

    fallback_query = STYLE_QUERIES[style]

    if search_query != fallback_query:

        search_queries.append(fallback_query)



    search_results = []



    for candidate_query in search_queries:

        try:

            with DDGS() as search:

                search_results = list(

                    search.text(candidate_query, max_results=limit)

                )



            if search_results:

                break



        except Exception:

            # Try the next query instead of failing the whole API request.

            search_results = []



    if not search_results:

        return []



    for item in search_results:

        url = item.get("href", "")



        if not is_public_url(url):

            continue



        results.append({

            "title": item.get("title", "Website reference"),

            "url": url,

            "description": item.get("body", ""),

            "domain": urlparse(url).netloc,

            "screenshot_url": None,

        })



    return results





def capture_website_screenshot(url: str):

    if not is_public_url(url):

        raise ValueError("Invalid or non-public website URL.")



    import os



    access_key = os.getenv("SCREENSHOTONE_ACCESS_KEY")



    if not access_key:

        raise RuntimeError("ScreenshotOne API key is missing.")



    response = requests.get(

        "https://api.screenshotone.com/take",

        params={

            "url": url,

            "viewport_width": 1440,

            "viewport_height": 1000,

            "format": "jpeg",

            "response_type": "json",

            "cache": "true",

        },

        headers={

            "X-Access-Key": access_key

        },

        timeout=60,

    )



    response.raise_for_status()



    data = response.json()



    screenshot_url = data.get("screenshot_url")



    if not screenshot_url:

        raise RuntimeError("ScreenshotOne did not return a screenshot URL.")



    return screenshot_url



def search_individual_design_images(
    query: str,
    limit: int = 12,
    page: int = 1,
    source_url: str = "",
):
    """
    Search for individual design images, optionally restricted to a
    selected website domain. Supports progressive page loading.
    """
    query = query.strip()

    if not query:
        raise ValueError("A design search query is required.")

    page = max(1, page)
    limit = max(1, min(limit, 24))

    search_query = query
    source_domain = ""

    if source_url.strip():
        if not is_public_url(source_url):
            raise ValueError("The selected website URL is invalid.")

        source_domain = urlparse(source_url).hostname or ""

        if not source_domain:
            raise ValueError("Could not identify the selected website domain.")

        search_query = f"site:{source_domain} {query}"

    results = []

    try:
        with DDGS() as search:
            image_results = list(
                search.images(
                    search_query,
                    max_results=limit,
                    page=page,
                    safesearch="moderate",
                )
            )

        for item in image_results:
            image_url = item.get("image", "")
            source = item.get("url", "")

            if not image_url.startswith(("https://", "http://")):
                continue

            results.append({
                "title": item.get("title", "Design reference"),
                "image_url": image_url,
                "thumbnail_url": item.get("thumbnail", "") or image_url,
                "source_url": source,
                "source": item.get("source", ""),
                "source_domain": source_domain,
            })

    except Exception as error:
        raise RuntimeError(
            f"Image discovery failed: {type(error).__name__}: {error}"
        )

    return results
