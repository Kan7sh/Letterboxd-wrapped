import json
from django.test import SimpleTestCase, Client


class APIPrivacyBoundaryTests(SimpleTestCase):
    def setUp(self):
        self.client = Client()

    def test_health(self):
        response = self.client.get("/api/health/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["status"], "ok")

    def test_retrieval_status_fails_closed(self):
        response = self.client.get("/api/retrieval/status/")
        self.assertEqual(response.status_code, 200)
        self.assertFalse(response.json()["enabled"])
        self.assertEqual(response.json()["reason"], "authorized_method_unverified")

    def test_challenge_and_verification_never_issue_or_verify(self):
        for path in ("/api/ownership/challenges/", "/api/ownership/verify/"):
            response = self.client.post(path, data=json.dumps({"username": "not-sent-to-anywhere"}), content_type="application/json")
            self.assertEqual(response.status_code, 503)
            self.assertFalse(response.json()["enabled"])
            self.assertNotIn("not-sent-to-anywhere", response.content.decode())

    def test_diary_preview_returns_sample_contract_without_contacting_letterboxd(self):
        response = self.client.post(
            "/api/diary/preview/",
            data=json.dumps({"username": "demo_user", "year": 2025}),
            content_type="application/json",
        )
        self.assertEqual(response.status_code, 200)
        body = response.json()
        self.assertEqual(body["source"], "mock")
        self.assertEqual(body["profile"], {"username": "demo_user", "year": 2025})
        self.assertEqual(len(body["entries"]), 4)
        self.assertEqual(body["entries"][0]["title"], "The Grand Budapest Hotel")
        self.assertIsNone(body["entries"][0]["poster_url"])
        self.assertIn("No Letterboxd profile was contacted", body["notice"])

    def test_diary_preview_validates_json_username_and_year(self):
        invalid_requests = (
            (b"{", "invalid_json"),
            (json.dumps({"year": 2025}).encode(), "username_required"),
            (json.dumps({"username": "demo", "year": True}).encode(), "invalid_year"),
            (json.dumps({"username": "demo", "year": 2101}).encode(), "invalid_year"),
        )
        for body, expected_error in invalid_requests:
            with self.subTest(expected_error=expected_error, body=body):
                response = self.client.post(
                    "/api/diary/preview/",
                    data=body,
                    content_type="application/json",
                )
                self.assertEqual(response.status_code, 400)
                self.assertEqual(response.json()["error"], expected_error)
