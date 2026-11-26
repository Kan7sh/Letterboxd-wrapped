import json
from django.http import JsonResponse
from django.views.decorators.http import require_GET, require_POST
import requests
from bs4 import BeautifulSoup

import json
import re
import requests

from datetime import date
from urllib.parse import urljoin
from bs4 import BeautifulSoup
from django.http import JsonResponse
from django.views.decorators.http import require_POST

import json
import re
from urllib.parse import urljoin

from bs4 import BeautifulSoup
from playwright.sync_api import sync_playwright, TimeoutError as PlaywrightTimeoutError

BASE_URL = "https://letterboxd.com"


def iso_duration_to_minutes(duration):
    if not duration:
        return None

    match = re.match(r"PT(?:(\d+)H)?(?:(\d+)M)?", duration)

    if not match:
        return None

    hours = int(match.group(1) or 0)
    minutes = int(match.group(2) or 0)

    return hours * 60 + minutes


def get_movie_details(page, movie_url):
    try:
        page.goto(movie_url, wait_until="domcontentloaded", timeout=30000)

        soup = BeautifulSoup(page.content(), "html.parser")

        poster = soup.find("meta", property="og:image")
        poster_url = poster.get("content") if poster else None

        runtime_minutes = None

        for script in soup.find_all(
            "script",
            type="application/ld+json"
        ):
            try:
                data = json.loads(script.string or script.get_text())
            except (json.JSONDecodeError, TypeError):
                continue

            items = data if isinstance(data, list) else [data]

            for item in items:
                if isinstance(item, dict):
                    duration = item.get("duration")
                    runtime_minutes = iso_duration_to_minutes(duration)

                    if runtime_minutes:
                        break

            if runtime_minutes:
                break

        return poster_url, runtime_minutes

    except Exception as e:
        print(f"Movie details error: {movie_url} - {e}")
        return None, None


def scrape_letterboxd_diary(username, year):

    movies = []

    with sync_playwright() as p:
        browser = p.chromium.launch_persistent_context(
            user_data_dir="./letterboxd_chrome_profile",
            channel="chrome",
            headless=False,
            viewport={"width": 1366, "height": 768},
            locale="en-US"
        )

        page = browser.pages[0] if browser.pages else browser.new_page()


        page_url = f"{BASE_URL}/{username}/diary/films/"
        visited_pages = set()

        try:
            while page_url and page_url not in visited_pages:

                visited_pages.add(page_url)

                print("Opening:", page_url)

                page.goto(
                    page_url,
                    wait_until="domcontentloaded",
                    timeout=60000
                )

                # Wait for the actual diary rows.
                # If Cloudflare appears, complete its verification
                # manually in the opened browser window.
                try:
                    page.wait_for_selector(
                        "tr.diary-entry-row",
                        timeout=120000
                    )
                except PlaywrightTimeoutError:
                    raise Exception(
                        "Diary rows did not load. Check whether "
                        "Letterboxd is showing a verification page."
                    )

                soup = BeautifulSoup(page.content(), "html.parser")

                rows = soup.select("tr.diary-entry-row")

                print("Rows found:", len(rows))

                for row in rows:

                    date_element = row.select_one("a.daydate")

                    if not date_element:
                        continue

                    date_match = re.search(
                        r"/for/(\d{4}/\d{2}/\d{2})/",
                        date_element.get("href", "")
                    )

                    if not date_match:
                        continue

                    watched_at = date_match.group(1).replace("/", "-")

                    if int(watched_at[:4]) != year:
                        continue

                    title_element = row.select_one("h2.primaryname a")

                    if not title_element:
                        continue

                    title = title_element.get_text(strip=True)

                    movie_url = urljoin(
                        BASE_URL,
                        title_element.get("href", "")
                    )

                    release_element = row.select_one(
                        "td.col-releaseyear span"
                    )

                    release_year = None

                    if release_element:
                        try:
                            release_year = int(
                                release_element.get_text(strip=True)
                            )
                        except ValueError:
                            pass

                    rating_element = row.select_one("input.rateit-field")

                    rating = None

                    if rating_element:
                        try:
                            rating_value = int(
                                rating_element.get("value", 0)
                            )

                            if rating_value > 0:
                                rating = rating_value / 2

                        except (ValueError, TypeError):
                            pass

                    print("Fetching movie:", title)

                    poster_url, runtime_minutes = get_movie_details(
                        page,
                        movie_url
                    )

                    movies.append({
                        "title": title,
                        "watched_at": watched_at,
                        "rating": rating,
                        "runtime_minutes": runtime_minutes,
                        "release_year": release_year,
                        "poster_url": poster_url
                    })

                # Navigate to the next diary page
                next_page = soup.select_one("div.pagination a.next")

                if next_page:
                    page_url = urljoin(
                        BASE_URL,
                        next_page.get("href")
                    )
                else:
                    page_url = None

        finally:
            browser.close()

    return movies



@require_GET
def health(_request):
    return JsonResponse({"status": "ok", "service": "reel-year-api"})


@require_POST
def diary_preview(request):

    try:
        payload = json.loads(request.body)

    except (json.JSONDecodeError, UnicodeDecodeError):
        return JsonResponse({
            "error": "invalid_json",
            "message": "Request body must be valid JSON."
        }, status=400)

    if not isinstance(payload, dict):
        return JsonResponse({
            "error": "invalid_request",
            "message": "Request body must be a JSON object."
        }, status=400)

    username = payload.get("username")

    if not isinstance(username, str):
        return JsonResponse({
            "error": "username_required",
            "message": "Provide a username string."
        }, status=400)

    username = username.strip()

    if not username or len(username) > 50:
        return JsonResponse({
            "error": "invalid_username",
            "message": "Username must be 1-50 characters."
        }, status=400)

    year = payload.get("year", 2025)

    if (
        isinstance(year, bool)
        or not isinstance(year, int)
        or not 1870 <= year <= 2100
    ):
        return JsonResponse({
            "error": "invalid_year",
            "message": "Year must be an integer from 1870 to 2100."
        }, status=400)

    try:

        entries = scrape_letterboxd_diary(username, year)

        return JsonResponse({
            "source": "letterboxd",
            "profile": {
                "username": username,
                "year": year
            },
            "entries": entries,
            "total": len(entries)
        })
    except Exception as e:
        print("SCRAPING ERROR:", repr(e))

        return JsonResponse({
            "error": "scraping_failed",
            "message": str(e)
        }, status=502)


