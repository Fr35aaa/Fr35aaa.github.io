(() => {
  'use strict';
  const archive = document.getElementById('archive');
  const reader = document.getElementById('reader');
  const list = document.getElementById('article-list');
  const status = document.getElementById('status');
  const count = document.getElementById('article-count');
  const title = document.getElementById('article-title');
  const banner = document.getElementById('article-banner');
  const body = document.getElementById('article-body');
  let articles = [];

  function showArchive(message) {
    reader.hidden = true;
    archive.hidden = false;
    document.title = 'Ja1l13reak5 — Fr35aa Be33y';
    status.hidden = !message;
    status.textContent = message || '';
  }

  function render() {
    const id = new URLSearchParams(location.search).get('article');
    if (!id) {
      showArchive(articles.length ? '' : 'No articles yet. Check back soon.');
      return;
    }
    const article = articles.find(item => item.id === id);
    if (!article) {
      showArchive('Article not found. Choose an article below.');
      return;
    }
    archive.hidden = true;
    reader.hidden = false;
    title.textContent = article.title;
    body.textContent = 'Loading article…';
    banner.hidden = !article.image;
    if (article.image) {
      banner.src = article.image;
      banner.alt = `Banner for ${article.title}`;
    } else {
      banner.removeAttribute('src');
      banner.alt = '';
    }
    document.title = `${article.title} — Ja1l13reak5`;
    fetch(article.bodyFile)
      .then(response => {
        if (!response.ok) throw new Error('Article unavailable');
        return response.text();
      })
      .then(text => {
        if (new URLSearchParams(location.search).get('article') !== article.id) return;
        body.textContent = text.split(/\r?\n/).slice(article.bodyStartLine).join('\n').trim();
      })
      .catch(() => {
        if (new URLSearchParams(location.search).get('article') === article.id) {
          body.textContent = 'Could not load this article. Please try again later.';
        }
      });
  }

  function makeCard(article, index) {
    const link = document.createElement('a');
    link.className = 'article-card';
    link.href = `?article=${encodeURIComponent(article.id)}`;
    const media = document.createElement('div');
    media.className = 'card-media';
    if (article.image) {
      const image = document.createElement('img');
      image.src = article.image;
      image.alt = '';
      image.loading = 'lazy';
      media.append(image);
    } else {
      const mark = document.createElement('span');
      mark.className = 'card-mark';
      mark.setAttribute('aria-hidden', 'true');
      mark.textContent = '✳';
      media.append(mark);
    }
    const details = document.createElement('div');
    details.className = 'card-details';
    const meta = document.createElement('span');
    meta.className = 'card-meta';
    meta.textContent = `ARTICLE / ${String(index + 1).padStart(2, '0')}`;
    const heading = document.createElement('h3');
    heading.textContent = article.title;
    const excerpt = document.createElement('p');
    excerpt.className = 'card-excerpt';
    excerpt.textContent = article.body;
    const action = document.createElement('span');
    action.className = 'card-action';
    action.textContent = 'Read article ↗';
    details.append(meta, heading, excerpt, action);
    link.append(media, details);
    return link;
  }

  fetch('./articles.json')
    .then(response => {
      if (!response.ok) throw new Error('Article index unavailable');
      return response.json();
    })
    .then(data => {
      if (!Array.isArray(data)) throw new Error('Invalid article index');
      articles = data;
      list.replaceChildren(...articles.map(makeCard));
      count.textContent = `${String(articles.length).padStart(2, '0')} ${articles.length === 1 ? 'ARTICLE' : 'ARTICLES'}`;
      render();
    })
    .catch(() => {
      showArchive('Could not load articles. Please try again later.');
    });
})();