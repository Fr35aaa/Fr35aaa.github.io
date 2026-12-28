# Adding an article

Add a UTF-8 `.txt` file in this directory. The first non-empty line is the
article title; all following lines are the article text. Blank lines and line
breaks are preserved. For example:

```text
An article title

The first paragraph.

The next paragraph.
```

For a banner, add an image with the **same filename stem**, such as
`my-article.txt` and `my-article.jpg`. Supported image types are `.jpg`,
`.jpeg`, `.png`, `.webp`, and `.gif`. A banner is optional; use only one image
per article. Names may contain spaces. Articles are shown in filename order.

Commit and push the files to the repository. The Pages workflow builds the
article index automatically and publishes the new article. To update or remove
an article, edit or delete its files and push again. Text is displayed as plain
text, not HTML or Markdown.

For local preview, run `python3 scripts/build-articles.py` after editing this
directory, then serve the repository with a local HTTP server. The generated
`Ja1l13reak5/articles.json` is a build artifact and should not be committed.