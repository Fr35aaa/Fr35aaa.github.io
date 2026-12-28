import importlib.util
import tempfile
import unittest
from pathlib import Path

SCRIPT = Path(__file__).resolve().parents[1] / "scripts" / "build-articles.py"
spec = importlib.util.spec_from_file_location("build_articles", SCRIPT)
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)


class BuildArticlesTests(unittest.TestCase):
    def test_title_body_and_encoded_matching_image(self):
        with tempfile.TemporaryDirectory() as temp:
            folder = Path(temp)
            (folder / "My Article.txt").write_text("\ufeff\nTitle here\n\nFirst line\nSecond line\n", encoding="utf-8")
            (folder / "My Article.PNG").write_bytes(b"image")
            (folder / "README.md").write_text("Ignored", encoding="utf-8")
            self.assertEqual(module.build_index(folder), [{
                "id": "My Article.txt",
                "title": "Title here",
                "body": "First line\nSecond line",
                "image": "../article/My%20Article.PNG",
            }])

    def test_empty_directory_and_optional_image(self):
        with tempfile.TemporaryDirectory() as temp:
            folder = Path(temp)
            self.assertEqual(module.build_index(folder), [])
            (folder / "note.txt").write_text("Just a title", encoding="utf-8")
            self.assertEqual(module.build_index(folder)[0]["image"], "")

    def test_ambiguous_banner_is_rejected(self):
        with tempfile.TemporaryDirectory() as temp:
            folder = Path(temp)
            (folder / "note.txt").write_text("Title", encoding="utf-8")
            (folder / "note.png").touch()
            (folder / "note.jpg").touch()
            with self.assertRaisesRegex(ValueError, "Multiple banner images"):
                module.build_index(folder)

    def test_empty_article_is_rejected(self):
        with tempfile.TemporaryDirectory() as temp:
            folder = Path(temp)
            (folder / "empty.txt").write_text("\n ", encoding="utf-8")
            with self.assertRaisesRegex(ValueError, "Article is empty"):
                module.build_index(folder)


if __name__ == "__main__":
    unittest.main()