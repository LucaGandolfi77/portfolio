(() => {
    const $ = selector => document.querySelector(selector);
    function element(tag, text = '', className = '') {
        const node = document.createElement(tag);
        node.className = className;
        node.textContent = text;
        return node;
    }

    for (let i = 1; i <= 88; i++) {
        const spark = element('i', '', 'spark');
        const size = i % 4 + 1;
        spark.style.cssText = `width:${size}px;height:${size}px;left:${i*73%101}%;top:${i*i*17%101}%;opacity:${i%7/8}`;
        $('.art').prepend(spark);
    }

    // The archive uses quoted fields and omits trailing empty ratings.
    function parseCSV(text) {
        return text.trim().split(/\r?\n/).slice(1).filter(line => line.trim()).map((line, index) => {
            const fields = [];
            let quoted = false, field = '';
            for (let i = 0; i < line.length; i++) {
                if (line[i] === '"') {
                    if (quoted && line[i+1] === '"') { field += '"'; i++; }
                    else quoted = !quoted;
                } else if (line[i] === ',' && !quoted) {
                    fields.push(field.trim());
                    field = '';
                } else field += line[i];
            }
            fields.push(field.trim());
            const [title, author, isbn, date, rating, hearts, tears] = fields;
            const year = /^\d{4}$/.test(date) ? date : '';
            return {title, key:title.toLowerCase(), author, isbn, year, rating, hearts, tears, index,
                search: normalize([title, author, year, isbn].join(' '))};
        });
    }

    const normalize = value => value.normalize('NFD').replace(/\p{M}/gu,'').replace(/’/g,"'").toLowerCase();
    const columns = ['title','year','rating','hearts','tears'];
    const paths = {
        rating:'M12 1L15.4 8L23 9L17.5 14.5L19 22L12 18.4L5 22L6.5 14.5L1 9L8.6 8Z',
        hearts:'M12 22C-10 8 6 -4 12 6C18 -4 34 8 12 22Z',
        tears:'M12 1Q4 11 4 15A8 8 0 0 0 20 15Q20 11 12 1'
    };
    const colors = ['#af4359','#337b79','#69519f','#a06931','#315da2','#933e71'];
    const limit = 12;
    let books = [], page = 0, sort = 'rating', direction = -1, failed = false;
    let lang = 'en', labels, loading = true;
    const distinct = {
        it:'titoli distinti', en:'distinct titles', es:'títulos distintos', fr:'titres distincts',
        de:'verschiedene Titel', sv:'unika titlar', ru:'уникальных названий',
        zh:'种书名', ja:'タイトル', ar:'عنوانًا مختلفًا', he:'כותרים שונים'
    };

    const controls = {
        it:['Scaffale','Lista','Scegli un libro per leggere il retro','Copertina','Retro','Riponi'],
        en:['Shelf','List','Pick a book to read the back in Italian','Cover','Back','Put back'],
        fr:['Étagère','Liste','Choisissez un livre pour lire le résumé en italien','Couverture','Résumé','Ranger'],
        es:['Estante','Lista','Elige un libro para leer la reseña en italiano','Portada','Contraportada','Devolver'],
        de:['Regal','Liste','Buch wählen und italienischen Klappentext lesen','Cover','Rückseite','Zurücklegen'],
        sv:['Bokhylla','Lista','Välj en bok för att läsa baksidan på italienska','Omslag','Baksida','Lägg tillbaka'],
        ru:['Полка','Список','Выберите книгу, чтобы прочитать описание на итальянском','Обложка','Описание','Вернуть'],
        zh:['书架','列表','选择一本书阅读意大利语简介','封面','封底','放回'],
        ja:['本棚','一覧','本を選んでイタリア語の紹介文を読む','表紙','裏表紙','戻す'],
        ar:['الرف','القائمة','اختر كتابًا لقراءة الملخص بالإيطالية','الغلاف','الملخص','إعادة'],
        he:['מדף','רשימה','בחרו ספר לקריאת תקציר באיטלקית','כריכה','תקציר','החזרה']
    };
    const spineLabels = {
        it:['Dorsi','Mescola','Lunghezza','Lo spessore indica la lunghezza stimata.'],
        en:['Spines','Shuffle','Length','Thickness reflects estimated length.'],
        fr:['Dos','Mélanger','Longueur','L’épaisseur indique la longueur estimée.'],
        es:['Lomos','Mezclar','Extensión','El grosor indica la extensión estimada.'],
        de:['Buchrücken','Mischen','Umfang','Die Dicke zeigt den geschätzten Umfang.'],
        sv:['Ryggar','Blanda','Längd','Tjockleken visar uppskattad längd.'],
        ru:['Корешки','Перемешать','Объём','Толщина отражает примерный объём.'],
        zh:['书脊','打乱','篇幅','厚度表示估计篇幅。'],
        ja:['背表紙','シャッフル','長さ','厚さは推定の長さを表します。'],
        ar:['الكعوب','خلط','الطول','يعكس السُمك الطول التقديري.'],
        he:['שדרות','ערבוב','אורך','העובי מציין אורך משוער.']
    };
    let view = 'shelves';
    let packed = false;
    let arrangement = 0;
    let visibleBooks = [];
    const spinePanel = $('#spinePanel');

    function spineBook(book, flat, lean = 0) {
        const button = element('button','','spine' + (flat ? ' flat' : ''));
        button.type = 'button';
        button.lang = 'it';
        const title = book.title[0].toUpperCase()+book.title.slice(1);
        button.title = [title,book.author].filter(Boolean).join(' · ');
        button.setAttribute('aria-label',button.title);
        button.setAttribute('aria-haspopup','dialog');
        const style = button.style;
        style.setProperty('--cloth',colors[book.index % colors.length]);
        style.setProperty('--weight', 0.62 + 0.24 * book.lengthBand);
        style.setProperty('--height', (title.length > 38 ? 248 : 196 + (book.index * 37 % 55)) + 'px');
        if (title.length > 38) button.classList.add('longSpine');
        style.setProperty('--angle',lean+'deg');
        if (lean) {
            // Reserve room on the side the book leans towards.
            style.transformOrigin = lean > 0 ? 'left bottom' : 'right bottom';
            style[lean > 0 ? 'marginRight' : 'marginLeft'] =
                'calc(var(--height) * '+ Math.sin(Math.abs(lean)*Math.PI/180) +')';
        }
        const ornament = element('span',['✦','❖','✺','✥'][book.index%4],'foil');
        const name = element('span',title,'spineTitle');
        button.append(ornament,name);
        button.onclick = () => takeBook(book,button);
        return button;
    }

    function layoutSpines() {
        if (spinePanel.hidden) return;
        const width = spinePanel.clientWidth;
        const perRow = width >= 890 ? 12 : width >= 510 ? 6 : 4;
        const rows = [];
        for (let start=0; start<visibleBooks.length; start+=perRow) {
            const row = element('div','','plank');
            const batch = visibleBooks.slice(start,start+perRow);
            const pileSize = packed || batch.length < 4 || width < 285 ? 0 :
                perRow === 12 ? 3 : perRow === 6 ? 2 : start===4*(arrangement+1)%12 ? 2 : 0;
            const canLean = !packed && batch.length-pileSize >= 2;
            const pileAt = perRow===12 ? [4,2,6][arrangement] : (start===0) !== (arrangement===1) ? batch.length-pileSize : 0;
            const tilt = perRow === 12 ? 10 : width < 360 ? 5 : 8;
            const pile = element('div','','pile');
            let upright = 0;
            batch.forEach((book,i) => {
                if (i>=pileAt && i<pileAt+pileSize) {
                    if (i===pileAt) row.append(pile);
                    pile.append(spineBook(book,true));
                } else {
                    const lean = canLean && upright===1 ? -tilt :
                        canLean && upright===batch.length-pileSize-2 && upright>1 ? tilt : 0;
                    row.append(spineBook(book,false,lean));
                    upright++;
                }
            });
            rows.push(row);
        }
        spinePanel.replaceChildren(...rows);
        // Fit long titles in narrow bindings, taking the writing direction into account.
        const names = [...spinePanel.querySelectorAll('.spineTitle')];
        const overflows = el => el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1;
        for (const name of names.filter(overflows)) name.previousElementSibling.hidden = true;
        for (const size of [13,12,11]) {
            const tight = names.filter(overflows);
            if (!tight.length) break;
            for (const name of tight) name.style.fontSize = size+'px';
        }
    }
    let previousWidth = 0;
    new ResizeObserver(([entry]) => {
        if (entry.contentRect.width === previousWidth) return;
        previousWidth = entry.contentRect.width;
        layoutSpines();
    }).observe(spinePanel);

    function orderBy(key) {
        direction = sort === key && packed ? -direction :
            ['title','author'].includes(key) ? 1 : -1;
        packed = true;
        sort = key;
        page = 0;
        render();
    }

    $('#shuffle').onclick = () => {
        for (const book of books) book.shuffle = Math.random();
        packed = false;
        arrangement = (arrangement + 1) % 3;
        sort = 'shuffle';
        direction = 1;
        page = 0;
        render();
    };
    for (const button of document.querySelectorAll('[data-order]')) {
        button.onclick = () => orderBy(button.dataset.order);
    }

    const reader = $('#reader');
    const summaries = fetch('../../assets/books-it.json')
        .then(response => response.json())
        .catch(() => ({}));
    let currentBook;

    function coverContents(book) {
        const name = element('span', book.title[0].toUpperCase()+book.title.slice(1), 'name');
        if (book.title.length > 32) name.classList.add('long');
        const emblem = element('span', ['✷','☽','✧','❧','✺','✥'][book.index % 6], 'emblem');
        emblem.setAttribute('aria-hidden','true');
        return [emblem, name, element('span', book.author, 'writer')];
    }

    function shelfBook(book) {
        const button = element('button','','binding');
        button.title = [book.title,book.author].filter(Boolean).join(' · ');
        button.type = 'button';
        button.lang = 'it';
        button.setAttribute('aria-haspopup','dialog');
        button.style.setProperty('--cloth', colors[book.index % colors.length]);
        button.append(...coverContents(book));
        button.onclick = () => takeBook(book,button);
        const slot = element('div','','slot');
        slot.append(button);
        return slot;
    }

    function turn(front) {
        $('#volume').classList.toggle('turned', !front);
        $('#front').setAttribute('aria-hidden',String(!front));
        $('#back').setAttribute('aria-hidden',String(front));
        $('#back').inert = front;
        $('#flip').textContent = '↻  ' + controls[lang][front ? 4 : 3];
    }

    function takeBook(book,button) {
        currentBook = book;
        const volume = $('#volume');
        volume.style.setProperty('--cloth',button.style.getPropertyValue('--cloth'));
        $('#front').replaceChildren(...coverContents(book));
        $('#bookName').textContent = book.title[0].toUpperCase()+book.title.slice(1);
        $('#byline').textContent = book.author;
        $('#blurb').textContent = '…';
        $('#uncertain').hidden = $('#source').hidden = true;
        summaries.then(entries => {
            if (currentBook !== book) return;
            const entry = entries[book.key];
            $('#blurb').textContent = entry?.text || 'Presentazione non disponibile.';
            $('#uncertain').hidden = !entry?.uncertain;
            $('#source').hidden = !entry?.source;
            if (entry?.source) $('#source').href = entry.source;
        });
        button.classList.add('taken');
        turn(false);
        reader.showModal();
        $('#back').scrollTop = 0;
        if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
            const from = button.getBoundingClientRect();
            const to = volume.getBoundingClientRect();
            const x = from.left + from.width/2 - to.left - to.width/2;
            const y = from.top + from.height/2 - to.top - to.height/2;
            volume.animate([
                {transform:'translate('+x+'px,'+y+'px) scale('+from.width/to.width+') rotateY(0deg)'},
                {transform:'translate(0,0) scale(1) rotateY(180deg)'}
            ],{duration:540,easing:'cubic-bezier(.22,.74,.28,1)'});
        }
    }

    $('#flip').onclick = () => turn($('#volume').classList.contains('turned'));
    $('#volume').onclick = event => {
        if (!event.target.closest('a') && !window.getSelection().toString()) $('#flip').click();
    };
    $('#close').onclick = () => reader.close();
    reader.onclick = event => { if (event.target === reader) reader.close(); };
    reader.onclose = () => {
        $('.taken')?.classList.remove('taken');
        currentBook = null;
    };
    for (const button of document.querySelectorAll('.modes button')) {
        button.onclick = () => { view = button.id; render(); };
    }

    function bookRow(book) {
        book = book.original;
        const row = element('tr');
        const cover = element('span', book.title[0].toUpperCase(), 'cover');
        cover.style.setProperty('--cloth', colors[book.index % colors.length]);
        cover.setAttribute('aria-hidden','true');
        const info = element('div');
        info.append(element('strong',book.title[0].toUpperCase()+book.title.slice(1)),element('small',book.author));
        const cell = element('div','','book');
        cell.append(cover,info);
        row.insertCell().append(cell);
        row.insertCell().textContent = book.year || '—';
        for (const key of Object.keys(paths)) {
            const td = row.insertCell();
            if (!book[key]) { td.textContent = '—'; continue; }
            const score = element('span','','score');
            score.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[key]}"/></svg>`;
            score.append(book[key]);
            td.append(score);
        }
        return row;
    }

    function render() {
        if (!labels) return;
        const t = labels.table;
        const query = normalize($('#query').value.trim());
        const results = books.filter(book => book.search.includes(query));
        results.sort((a,b) => {
            if (!a[sort] || !b[sort]) return Number(!!b[sort])-Number(!!a[sort]);
            return direction * (['title','author'].includes(sort) ? a[sort].localeCompare(b[sort],lang) : a[sort]-b[sort]);
        });
        const pages = Math.ceil(results.length / limit);
        $('#stats').textContent = books.length ? `${books.length} ${lang==='de' ? labels.page.heading : labels.page.heading.toLowerCase()}  ·  ${new Set(books.map(b=>b.key)).size} ${distinct[lang]}` : '';
        $('#status').textContent = loading ? '…' : failed ? (lang==='it'?'Archivio non disponibile.':'Archive unavailable.') :
            !results.length ? t.noResults : query ? results.length+' '+t.results : '';
        for (const button of document.querySelectorAll('.modes button')) {
            button.setAttribute('aria-pressed',String(view === button.id));
        }
        $('#hint').hidden = view === 'list';
        $('#shelf').hidden = view !== 'shelves' || !results.length;
        $('table').hidden = view !== 'list' || !results.length;
        $('#spineTools').hidden = view !== 'spines';
        spinePanel.hidden = view !== 'spines' || !results.length;
        for (const button of document.querySelectorAll('[data-order]')) {
            const key = button.dataset.order;
            const active = packed && sort === key;
            button.setAttribute('aria-pressed',String(active));
            const label = key === 'lengthBand' ? spineLabels[lang][2] : t[key];
            button.textContent = label + (active ? direction===1 ? ' ↑' : ' ↓' : '');
        }
        document.querySelectorAll('th').forEach((th,i) => {
            if (columns[i] === sort) th.setAttribute('aria-sort',direction===1?'ascending':'descending');
            else th.removeAttribute('aria-sort');
        });
        visibleBooks = results.slice(page*limit,(page+1)*limit);
        $('#shelf').replaceChildren(...(view === 'shelves' ? visibleBooks.map(shelfBook) : []));
        $('tbody').replaceChildren(...(view === 'list' ? visibleBooks.map(bookRow) : []));
        layoutSpines();
        $('nav').hidden = pages <= 1;
        $('#prev').disabled = page === 0;
        $('#next').disabled = page+1 >= pages;
        $('#page').textContent = `${page+1} / ${pages}`;
    }

    function translate(language, data) {
        lang = language;
        labels = data;
        const [shelf,list,hint,,,close] = controls[lang];
        $('#shelves').textContent = shelf;
        $('#spines').textContent = spineLabels[lang][0];
        $('#shuffle').textContent = '⤨ ' + spineLabels[lang][1];
        $('#estimate').textContent = spineLabels[lang][3];
        $('#list').textContent = list;
        $('#hint').textContent = hint;
        $('#close').textContent = close;
        document.title = data.page.title;
        const title = lang==='it' ? ['La mia','biblioteca'] : lang==='en' ? ['My','library'] : ['',data.page.heading];
        $('h1').replaceChildren(title[0]+' ',element('em',title[1]));
        $('#heading').textContent = data.sections.read.title;
        $('#query').placeholder = data.table.search;
        $('#query').setAttribute('aria-label',data.table.search);
        $('#prev').setAttribute('aria-label',lang==='it'?'Pagina precedente':'Previous page');
        $('#next').setAttribute('aria-label',lang==='it'?'Pagina successiva':'Next page');
        $('thead tr').replaceChildren(...columns.map(key => {
            const th = element('th');
            th.scope = 'col';
            const button = element('button',lang==='it' && key==='rating' ? 'Voto' : data.table[key]);
            button.title = data.table[key];
            button.onclick = () => {
                direction = sort === key ? -direction : key==='title' ? 1 : -1;
                packed = true;
                sort = key;
                page = 0;
                render();
            };
            th.append(button);
            return th;
        }));
        $('aside').replaceChildren(...['recommended','quotes','life'].map(key => {
            const section = data.sections[key];
            const details = element('details');
            details.append(element('summary',section.title),...section.items.map(item => element('p',item)));
            return details;
        }));
        render();
    }

    $('#query').oninput = () => { page = 0; render(); };
    function move(delta) {
        page += delta;
        render();
        $('#catalog').scrollIntoView();
    }
    $('#prev').onclick = () => move(-1);
    $('#next').onclick = () => move(1);
    window.addEventListener('portfolio:langchange', e => translate(e.detail.lang,e.detail.translations.books));
    fetch('../../labs/books/old_books.csv')
        .then(response => {
            if (!response.ok) throw Error(response.status);
            return response.text();
        })
        .then(async text => {
            const entries = await summaries;
            books = parseCSV(text).map(book => {
                const entry = entries[book.key];
                const title = entry?.title ?? book.title;
                const author = entry?.author ?? book.author;
                return {...book, original:book, title, author, lengthBand:entry?.lengthBand ?? 3, search:book.search+' '+normalize(title+' '+author)};
            });
        })
        .catch(error => { failed = true; console.warn(error); })
        .finally(() => { loading = false; render(); });
})();
