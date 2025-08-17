    const API = 'https://dummyjson.com';

   
    let state = {
      page: 1,
      limit: 12,
      total: 0,
      search: '',
      tag: null,
      cache: new Map(),
    };

    const el = (sel) => document.querySelector(sel);
    const grid = el('#grid');

    function setLoading(cards = 12){
      grid.innerHTML = Array.from({length: cards}).map(()=>`<div class="card"><div class="skeleton" style="height:64px"></div><div class="skeleton"></div></div>`).join('');
    }

    function sanitize(str){
      return str.replace(/[&<>"']/g, (c)=> ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;','\'':'&#39;'}[c]));
    }

    function cut(text, n=140){
      return text.length>n ? text.slice(0,n).trim()+ '…' : text;
    }

    function renderPosts(posts){
      grid.innerHTML = posts.map(p => `
        <article class="card" data-id="${p.id}">
          <div class="title">${sanitize(p.title)}</div>
          <p class="body">${sanitize(cut(p.body, 160))}</p>
          <div class="tags">${p.tags?.map(t=>`<span class="tag">#${sanitize(t)}</span>`).join('')||''}</div>
          <div class="meta">
            <div class="likes">❤️ <span>${p.reactions?.likes ?? p.reactions ?? 0}</span></div>
            <div style="display:flex; gap:8px">
              <button class="btn" data-open="${p.id}">عرض</button>
              <button class="btn secondary" data-like="${p.id}">إعجاب</button>
            </div>
          </div>
        </article>
      `).join('');
    }

    async function fetchJSON(url){
      
      if(state.cache.has(url)) return state.cache.get(url);
      const res = await fetch(url);
      if(!res.ok) throw new Error('HTTP '+res.status);
      const data = await res.json();
      state.cache.set(url, data);
      return data;
    }

    async function load(){
      setLoading();
      const skip = (state.page-1) * state.limit;
      const base = `${API}/posts?limit=${state.limit}&skip=${skip}`;
      const q = state.search ? `&q=${encodeURIComponent(state.search)}` : '';
      const url = state.tag ? `${API}/posts/tag/${encodeURIComponent(state.tag)}?limit=${state.limit}&skip=${skip}` : (base + q);
      const data = await fetchJSON(url);
      const posts = data.posts || data;
      state.total = data.total ?? posts.length;
      renderPosts(posts);
      el('#pageInfo').textContent = `صفحة ${state.page}`;
    }

    async function buildTagsToolbar(){
      
      const data = await fetchJSON(`${API}/posts?limit=0`);
      const posts = data.posts || [];
      const set = new Set();
      posts.forEach(p=> (p.tags||[]).frEach(t=> set.add(t)));
      const tags = Array.from(set).sort();
      const toolbar = el('#toolbar');
      toolbar.innerHTML = ['الكل', ...tags].map(t=>`<button class="chip${t==='الكل'?' active':''}" data-tag="${t==='الكل'?'':t}">${t}</button>`).join('');
      toolbar.addEventListener('click', (e)=>{
        const btn = e.target.closest('.chip');
        if(!btn) return;
        toolbar.querySelectorAll('.chip').forEach(c=>c.classList.remove('active'));
        btn.classList.add('active');
        state.tag = btn.dataset.tag || null;
        state.page = 1;
        load();
      });
    }

    async function openPost(id){
      try{
        const [post, comments] = await Promise.all([
          fetchJSON(`${API}/posts/${id}`),
          fetchJSON(`${API}/posts/${id}/comments`)
        ]);
        el('#mTitle').textContent = post.title;
        el('#mBody').textContent = post.body;
        el('#mTags').innerHTML = (post.tags||[]).map(t=>`<span class="tag">#${sanitize(t)}</span>`).join('');
        el('#mComments').innerHTML = comments.comments?.map(c=>`<div style="padding:10px;border:1px solid var(--border);border-radius:10px;margin:6px 0">
          <div style="font-weight:600">${sanitize(c.user?.username || (c.user?.fullName ?? 'مستخدم'))}</div>
          <div class="body">${sanitize(c.body)}</div>
        </div>`).join('') || '<div class="body">لا توجد تعليقات.</div>';
        el('#postModal').showModal();
      }catch(err){
        alert('تعذر فتح المنشور: '+ err.message);
      }
    }

    
    document.addEventListener('click', (e)=>{
      const openBtn = e.target.closest('[data-open]');
      if(openBtn) return openPost(openBtn.dataset.open);

      const likeBtn = e.target.closest('[data-like]');
      if(likeBtn){
        const card = likeBtn.closest('.card');
        if(!card) return;
        const span = card.querySelector('.likes span');
        span.textContent = Number(span.textContent||0) + 1;
      }
    });

    el('#closeModal').addEventListener('click', ()=> el('#postModal').close());
    el('#refresh').addEventListener('click', ()=>{ state.cache.clear(); load(); });

    el('#next').addEventListener('click', ()=>{ state.page++; load(); });
    el('#prev').addEventListener('click', ()=>{ if(state.page>1){ state.page--; load(); } });

    el('#search').addEventListener('input', (e)=>{
      state.search = e.target.value.trim();
      state.page = 1;
     
      clearTimeout(window.__t);
      window.__t = setTimeout(()=>{
        if(state.search){
          setLoading(6);
          fetchJSON(`${API}/posts/search?q=${encodeURIComponent(state.search)}&limit=${state.limit}`)
            .then(d=>{ state.total=d.total; renderPosts(d.posts||[]); el('#pageInfo').textContent = 'نتائج البحث'; })
            .catch(err=> alert('مشكلة في البحث: '+err.message));
        } else {
          load();
        }
      }, 300);
    });

   
    (async function init(){
      try{
        buildTagsToolbar();
        await load();
      }catch(err){
        grid.innerHTML = `<div style="grid-column:1/-1;padding:24px;border:1px solid var(--border);border-radius:16px;background:#0d1629">حدث خطأ في جلب البيانات: ${sanitize(err.message)}</div>`;
      }
    })();