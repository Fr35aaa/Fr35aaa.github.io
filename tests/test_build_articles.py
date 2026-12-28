import importlib.util
import os
import subprocess
import tempfile
import unittest
from unittest.mock import patch
from pathlib import Path

SCRIPT = Path(__file__).resolve().parents[1] / "scripts" / "build-articles.py"
spec = importlib.util.spec_from_file_location("build_articles", SCRIPT)
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)


class BuildArticlesTests(unittest.TestCase):
    def test_git_history_orders_unicode_uploads_newest_first(self):
        with tempfile.TemporaryDirectory() as temp:
            repo = Path(temp)
            folder = repo / "article"
            folder.mkdir()

            def git(*args, env=None):
                subprocess.run(["git", "-C", str(repo), *args], check=True,
                               capture_output=True, env=env)

            git("init")
            git("config", "user.name", "Test")
            git("config", "user.email", "test@example.com")
            (folder / "old.txt").write_text("Old title", encoding="utf-8")
            git("add", "article")
            old_env = {**os.environ, "GIT_AUTHOR_DATE": "2020-01-01T00:00:00+0000",
                       "GIT_COMMITTER_DATE": "2020-01-01T00:00:00+0000"}
            git("commit", "-m", "Add old", env=old_env)
            (folder / "新 article.txt").write_text("New title", encoding="utf-8")
            git("add", "article")
            new_env = {**os.environ, "GIT_AUTHOR_DATE": "2021-01-01T00:00:00+0000",
                       "GIT_COMMITTER_DATE": "2021-01-01T00:00:00+0000"}
            git("commit", "-m", "Add new", env=new_env)

            timestamps = module.latest_commit_times(folder)
            self.assertGreater(timestamps["新 article.txt"], timestamps["old.txt"])
            self.assertEqual([entry["id"] for entry in module.build_index(folder)],
                             ["新 article.txt", "old.txt"])

    def test_newest_article_is_listed_first(self):
        with tempfile.TemporaryDirectory() as temp:
            folder = Path(temp)
            (folder / "older.txt").write_text("Older", encoding="utf-8")
            (folder / "newer.txt").write_text("Newer", encoding="utf-8")
            with patch.object(module, "latest_commit_times", return_value={
                "older.txt": 100,
                "newer.txt": 200,
            }):
                entries = module.build_index(folder)
            self.assertEqual([entry["id"] for entry in entries], ["newer.txt", "older.txt"])

    def test_title_body_and_encoded_matching_image(self):
        with tempfile.TemporaryDirectory() as temp:
            folder = Path(temp)
            (folder / "My Article.txt").write_text("\ufeff\nTitle here\n\nFirst line\nSecond line\n", encoding="utf-8")
            (folder / "My Article.PNG").write_bytes(b"image")
            (folder / "README.md").write_text("Ignored", encoding="utf-8")
            self.assertEqual(module.build_index(folder), [{
                "id": "My Article.txt",
                "title": "Title here",
                "body": "First line Second line",
                "bodyFile": "../article/My%20Article.txt",
                "bodyStartLine": 2,
                "image": "../article/My%20Article.PNG",
            }])

    def test_empty_directory_and_optional_image(self):
        with tempfile.TemporaryDirectory() as temp:
            folder = Path(temp)
            self.assertEqual(module.build_index(folder), [])
            (folder / "note.txt").write_text("Just a title", encoding="utf-8")
            entry = module.build_index(folder)[0]
            self.assertEqual(entry["image"], "")
            self.assertEqual(entry["bodyFile"], "../article/note.txt")
            self.assertEqual(entry["bodyStartLine"], 1)
            self.assertEqual(entry["body"], "")

    def test_long_body_is_summarized_and_svg_is_matched(self):
        with tempfile.TemporaryDirectory() as temp:
            folder = Path(temp)
            (folder / "note.txt").write_text("Title\n\n" + "word " * 200, encoding="utf-8")
            (folder / "note.svg").write_text("<svg/>", encoding="utf-8")
            entry = module.build_index(folder)[0]
            self.assertEqual(len(entry["body"]), 180)
            self.assertEqual(entry["image"], "../article/note.svg")

    def test_markdown_heading_is_used_as_the_title(self):
        with tempfile.TemporaryDirectory() as temp:
            folder = Path(temp)
            (folder / "note.txt").write_text("## A clean title\n\nBody", encoding="utf-8")
            entry = module.build_index(folder)[0]
            self.assertEqual(entry["title"], "A clean title")
            self.assertEqual(entry["bodyStartLine"], 1)

    def test_long_payload_line_uses_filename_and_keeps_all_body_lines(self):
        with tempfile.TemporaryDirectory() as temp:
            folder = Path(temp)
            payload = "x" * 200
            (folder / "Large-Dump.txt").write_text(payload + "\nSecond line", encoding="utf-8")
            entry = module.build_index(folder)[0]
            self.assertEqual(entry["title"], "Large Dump")
            self.assertEqual(entry["bodyStartLine"], 0)
            self.assertEqual(entry["body"], payload[:180])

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