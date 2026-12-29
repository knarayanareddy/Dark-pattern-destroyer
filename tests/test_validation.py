import os
import sys
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "backend"))

from validation import is_http_url, normalize_severity


class ValidationTests(unittest.TestCase):
    def test_http_urls(self):
        self.assertTrue(is_http_url("https://example.com/account"))
        self.assertTrue(is_http_url("http://localhost:8000/test"))
        self.assertFalse(is_http_url("javascript:alert(1)"))
        self.assertFalse(is_http_url("file:///etc/passwd"))
        self.assertFalse(is_http_url("data:text/html,hi"))
        self.assertFalse(is_http_url(""))
        self.assertFalse(is_http_url("https://" + "a" * 3000))

    def test_severity_normalization(self):
        self.assertEqual(normalize_severity("critical"), "CRITICAL")
        self.assertEqual(normalize_severity("HIGH"), "HIGH")
        self.assertEqual(normalize_severity("<script>"), "MEDIUM")
        self.assertEqual(normalize_severity(None), "MEDIUM")


if __name__ == "__main__":
    unittest.main()
