(function () {
  let allPosts = [];
  let activeCategory = 'All';

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function renderList(query = '') {
    const grid = document.getElementById('blogPostsGrid');
    const q = query.trim().toLowerCase();
    const filtered = allPosts.filter((p) => {
      const catOk = activeCategory === 'All' || p.category === activeCategory;
      const qOk =
        !q ||
        p.title.toLowerCase().includes(q) ||
        (p.excerpt || '').toLowerCase().includes(q) ||
        (p.category || '').toLowerCase().includes(q);
      return catOk && qOk;
    });

    if (!filtered.length) {
      grid.innerHTML = '<p class="body-text">No articles match that search yet.</p>';
      return;
    }

    grid.className = 'blog-cards-grid';
    grid.innerHTML = filtered
      .map(
        (p) => `
      <article class="blog-card">
        <div class="blog-img-wrap">
          <img src="/${esc((p.ogImage || 'assets/4673.webp').replace(/^\/+/, ''))}" alt="${esc(p.title)}" loading="lazy" />
        </div>
        <div class="blog-card-body">
          <span class="article-cat">${esc(p.category || 'Life Clarity')} &bull; ${esc(p.readTime || '4 min read')}</span>
          <h3>${esc(p.title)}</h3>
          <p>${esc(p.excerpt || '')}</p>
          <a href="/blog.html?slug=${encodeURIComponent(p.slug)}" class="text-link">Read Article &rarr;</a>
        </div>
      </article>`
      )
      .join('');
  }

  function renderCategories() {
    const cats = ['All', ...new Set(allPosts.map((p) => p.category).filter(Boolean))];
    const wrap = document.getElementById('blogCatPills');
    wrap.innerHTML = cats
      .map(
        (c) => `<button type="button" class="chip ${c === activeCategory ? 'active' : ''}" data-cat="${esc(c)}">${esc(c)}</button>`
      )
      .join('');
    wrap.querySelectorAll('[data-cat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeCategory = btn.dataset.cat;
        renderCategories();
        renderList(document.getElementById('blogSearchInput').value);
      });
    });
  }

  function showArticle(post) {
    document.getElementById('blogListContainer').hidden = true;
    const shell = document.getElementById('blogArticleContainer');
    shell.hidden = false;

    document.title = post.seoTitle || `${post.title} | Rashi Dhingra`;
    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc && post.seoDescription) metaDesc.setAttribute('content', post.seoDescription);

    document.getElementById('blogHeroTitle').textContent = post.title;
    document.getElementById('blogHeroSub').textContent = post.excerpt || '';
    document.getElementById('articleMetaBar').innerHTML = `
      <span>By <strong>${esc(post.author || 'Rashi Dhingra')}</strong></span>
      <span>&bull;</span>
      <span>${esc(post.category || 'Insights')}</span>
      <span>&bull;</span>
      <span>${esc(post.publishedAt || '')}</span>
      <span>&bull;</span>
      <span>${esc(post.readTime || '4 min read')}</span>
    `;
    const img = document.getElementById('articleHeroImg');
    if (post.ogImage) {
      img.src = `/${post.ogImage.replace(/^\/+/, '')}`;
      img.alt = post.title;
      img.hidden = false;
    }
    document.getElementById('articleBodyHtml').innerHTML = post.content || '';
  }

  async function init() {
    const url = new URL(window.location.href);
    const pathMatch = url.pathname.match(/^\/blog\/([^/]+)/);
    const slug = pathMatch ? decodeURIComponent(pathMatch[1]) : url.searchParams.get('slug');

    if (slug) {
      try {
        const res = await fetch(`/api/public/blogs?slug=${encodeURIComponent(slug)}`);
        if (!res.ok) throw new Error('Not found');
        const data = await res.json();
        showArticle(data.post);
        return;
      } catch {
        // Fallback to list if not found
      }
    }

    const res = await fetch('/api/public/blogs');
    const data = await res.json();
    allPosts = data.posts || [];
    renderCategories();
    renderList();
    document.getElementById('blogSearchInput').addEventListener('input', (e) => renderList(e.target.value));
  }

  document.addEventListener('DOMContentLoaded', init);
})();
