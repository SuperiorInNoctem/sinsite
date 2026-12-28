/* Bouwt de pagina's op uit de bestanden in de map "data".
   Teksten, leden en foto's pas je aan via Pages CMS, niet hier. */
(function () {
    'use strict';

    // ---------------------------------------------------------------- Hulpjes

    // Maakt een HTML-element. Tekst wordt altijd als gewone tekst geplaatst.
    function maak(soort, eigenschappen, ...inhoud) {
        const element = document.createElement(soort);
        for (const [naam, waarde] of Object.entries(eigenschappen || {})) {
            if (waarde === undefined || waarde === null || waarde === false) continue;
            element.setAttribute(naam, waarde === true ? '' : waarde);
        }
        element.append(...inhoud.flat().filter((deel) => deel instanceof Node || (typeof deel === 'string' && deel !== '')));
        return element;
    }

    const lijst = (waarde) => (Array.isArray(waarde) ? waarde.filter(Boolean) : []);
    const tekst = (waarde) => (waarde === undefined || waarde === null ? '' : String(waarde).trim());

    async function haal(naam) {
        const antwoord = await fetch('/data/' + naam + '.json', { cache: 'no-cache' });
        if (!antwoord.ok) throw new Error(naam + '.json gaf fout ' + antwoord.status);
        return antwoord.json();
    }

    function veiligeLink(link) {
        const schoon = tekst(link);
        if (/^(https?:\/\/|mailto:|tel:|\/(?!\/)|#)/i.test(schoon)) return schoon;
        if (/^[\w-]+(\.[\w-]+)+([/?#].*)?$/.test(schoon)) return 'https://' + schoon;
        return null;
    }

    const naarBuiten = (link) => /^https?:/i.test(link) && new URL(link).host !== location.host;

    function linkje(link, eigenschappen, ...inhoud) {
        const adres = veiligeLink(link);
        if (!adres) return null;
        const buiten = naarBuiten(adres) ? { target: '_blank', rel: 'noopener' } : {};
        return maak('a', { href: adres, ...buiten, ...eigenschappen }, ...inhoud);
    }

    // Een foto die niet laadt, laat geen kapot plaatje achter.
    // "later" laadt de foto pas als hij bijna in beeld is. Alleen voor foto's met een vaste maat,
    // anders verschuift de pagina tijdens het scrollen.
    function foto(bron, omschrijving, klasse, { later = false, bijFout = null } = {}) {
        const vervanging = () => (bijFout ? bijFout() : null);
        const adres = veiligeLink(bron);
        if (!adres) return vervanging();
        const plaatje = maak('img', { alt: omschrijving, class: klasse, loading: later && 'lazy' });
        plaatje.addEventListener('error', () => {
            const ander = vervanging();
            if (ander) plaatje.replaceWith(ander); else plaatje.remove();
        });
        plaatje.addEventListener('load', () => {
            if (plaatje.naturalHeight > plaatje.naturalWidth) plaatje.classList.add('staand');
        });
        plaatje.src = adres;
        return plaatje;
    }

    // Laat van opgemaakte tekst alleen gewone opmaak door.
    const TOEGESTAAN = new Set(['P', 'BR', 'STRONG', 'B', 'EM', 'I', 'U', 'S', 'A', 'UL', 'OL', 'LI', 'H2', 'H3', 'H4', 'BLOCKQUOTE', 'HR']);
    const WEGLATEN = new Set(['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'TEMPLATE', 'SVG', 'MATH']);

    function opgemaakteTekst(html) {
        const bron = new DOMParser().parseFromString(tekst(html), 'text/html').body;
        const kopieer = (knoop) => {
            if (knoop.nodeType === Node.TEXT_NODE) return knoop.textContent;
            if (knoop.nodeType !== Node.ELEMENT_NODE || WEGLATEN.has(knoop.tagName.toUpperCase())) return null;
            const kinderen = [...knoop.childNodes].map(kopieer).flat();
            if (!TOEGESTAAN.has(knoop.tagName)) return kinderen;
            if (knoop.tagName === 'A') return linkje(knoop.getAttribute('href'), {}, ...kinderen) || kinderen;
            return maak(knoop.tagName, {}, ...kinderen);
        };
        return [...bron.childNodes].map(kopieer).flat();
    }

    // ---------------------------------------------------------------- Blokken

    const BLOKKEN = {
        foto_groot(blok) {
            return maak('header', { class: 'hero-image' },
                foto(blok.foto, tekst(blok.titel) || 'Superior in Noctem', 'hero-img'),
                tekst(blok.titel) && maak('h1', { class: 'hero-titel' + (tekst(blok.titel).length > 6 ? ' hero-titel-lang' : '') }, tekst(blok.titel)));
        },

        tellers(blok) {
            const tellers = lijst(blok.tellers);
            if (!tellers.length) return null;
            const rij = maak('div', { class: 'stats-grid', style: '--kolommen:' + Math.min(tellers.length, 4) },
                tellers.map((teller) => {
                    const jaar = Number(teller.vanaf_jaar);
                    const getal = jaar ? new Date().getFullYear() - jaar : Number(teller.getal) || 0;
                    const nummer = maak('div', { class: 'stat-nummer' }, '0');
                    telOp(nummer, getal, teller.plus === true);
                    return maak('div', { class: 'stat-item' },
                        maak('h3', { class: 'stat-titel' }, tekst(teller.titel)), nummer);
                }));
            return maak('section', { class: 'stats-sectie' }, rij);
        },

        collage(blok) {
            const verhaal = tekst(blok.tekst);
            return maak('section', { class: 'content-section' },
                tekst(blok.kop) && maak('h2', {}, tekst(blok.kop)),
                maak('div', { class: 'collage-grid' },
                    verhaal && maak('div', { class: 'collage-item tekst-blok' }, maak('p', {}, verhaal)),
                    lijst(blok.fotos).map((item) => {
                        const formaat = ['breed', 'hoog'].includes(item.formaat) ? item.formaat : 'normaal';
                        return foto(item.foto, 'Dispuutsleven S.I.N.', 'collage-item img-' + formaat, { later: true });
                    })));
        },

        tekst(blok) {
            return maak('section', { class: 'content-section smal-blok' },
                tekst(blok.kop) && maak('h2', {}, tekst(blok.kop)),
                maak('div', { class: 'lopende-tekst' }, opgemaakteTekst(blok.tekst)));
        },

        foto(blok) {
            const plaatje = foto(blok.foto, tekst(blok.bijschrift) || 'Foto van S.I.N.', 'losse-foto');
            return plaatje && maak('figure', { class: 'foto-blok' }, plaatje,
                tekst(blok.bijschrift) && maak('figcaption', {}, tekst(blok.bijschrift)));
        },

        knop(blok) {
            const knop = tekst(blok.tekst) && linkje(blok.link, { class: 'alumni-btn' }, tekst(blok.tekst));
            return knop ? maak('div', { class: 'knop-blok' }, knop) : null;
        },
    };

    const bouwBlokken = (blokken) => lijst(blokken).map((blok) => {
        const bouwer = Object.hasOwn(BLOKKEN, blok._block) ? BLOKKEN[blok._block] : null;
        return bouwer ? bouwer(blok) : null;
    }).filter(Boolean);

    function telOp(element, doel, metPlus) {
        const klaar = doel + (metPlus ? '+' : '');
        const stap = Math.max(1, Math.ceil(doel / (2500 / 30)));
        let huidig = 0;
        const klok = setInterval(() => {
            huidig += stap;
            if (huidig >= doel) {
                clearInterval(klok);
                element.textContent = klaar;
            } else {
                element.textContent = huidig;
            }
        }, 30);
    }

    // --------------------------------------------------------------- Liedbalk

    function bouwLied(lied) {
        if (!lied || lied.tonen !== true) return null;
        const regel = maak('div', { class: 'lied-container scrolling' }, tekst(lied.intro));
        speelLied(regel, lied);
        return maak('div', { class: 'lied-balk' }, regel);
    }

    async function speelLied(regel, lied) {
        const wacht = (ms) => new Promise((klaar) => setTimeout(klaar, ms));
        await wacht(5500);
        regel.classList.remove('scrolling');
        for (const woord of tekst(lied.tekst).split(/\s+/).filter(Boolean)) {
            regel.textContent = woord;
            await wacht(Math.max(250, woord.length * 60) + (/[,.]$/.test(woord) ? 500 : 0));
        }
        await wacht(500);
        regel.textContent = tekst(lied.slot);
    }

    // ----------------------------------------------------------------- Pagina's

    function bouwHome(data) {
        const blokken = bouwBlokken(data.blokken);
        if (blokken[0]) blokken[0].id = 'home';
        return [bouwLied(data.lied), ...blokken];
    }

    // Zonder foto komen de voorletters in het rondje te staan.
    function voorletters(naam) {
        const delen = tekst(naam).split(/\s+/).filter(Boolean);
        const letters = delen.length > 1 ? delen[0][0] + delen[delen.length - 1][0] : (delen[0] || '?')[0];
        return maak('div', { class: 'lid-foto lid-zonder-foto', 'aria-hidden': 'true' }, letters.toUpperCase());
    }

    function bouwLeden(data) {
        const lichtingen = lijst(data.lichtingen).map((lichting) =>
            maak('div', { class: 'lichting-container' },
                maak('h3', { class: 'lichting-titel' }, tekst(lichting.naam)),
                maak('div', { class: 'leden-grid' }, lijst(lichting.leden).map((lid) =>
                    maak('div', { class: 'lid-kaart' },
                        foto(lid.foto, tekst(lid.naam), 'lid-foto', { later: true, bijFout: () => voorletters(lid.naam) }),
                        maak('h3', {}, tekst(lid.naam)),
                        tekst(lid.studie) && maak('p', {}, tekst(lid.studie)))))));

        const oudLichting = (lichting) => {
            const namen = tekst(lichting.namen);
            return maak('div', { class: 'alumni-lichting' },
                foto(lichting.foto, tekst(lichting.naam), 'alumni-foto' + (lichting.groot ? ' oprichters-foto' : '')),
                maak('h3', {}, tekst(lichting.naam)),
                namen && maak('p', { class: 'alumni-namen' }, namen.includes(',') && maak('strong', {}, 'v.l.n.r.'), namen.includes(',') ? ' ' + namen : namen),
                tekst(lichting.missend) && maak('p', { class: 'alumni-missend' }, maak('strong', {}, 'Missend:'), ' ' + tekst(lichting.missend)));
        };
        const oudleden = lijst(data.oudleden);
        const groot = oudleden.filter((lichting) => lichting.groot);
        const gewoon = oudleden.filter((lichting) => !lichting.groot);

        return [
            maak('section', { class: 'content-section leden-sectie' },
                maak('h2', {}, tekst(data.titel)), lichtingen),
            oudleden.length ? maak('div', { class: 'alumni-sectie' },
                maak('h2', { class: 'alumni-titel' }, tekst(data.oudleden_titel)),
                groot.map((lichting) => maak('div', { class: 'alumni-oprichters' }, oudLichting(lichting))),
                maak('div', { class: 'alumni-grid' }, gewoon.map(oudLichting))) : null,
        ];
    }

    function melding(kop, uitleg) {
        return maak('section', { class: 'content-section melding' },
            maak('h2', {}, kop), maak('p', {}, uitleg),
            maak('p', {}, maak('a', { href: '/', class: 'alumni-btn' }, 'Naar de homepagina')));
    }

    // ------------------------------------------------------- Menu en onderkant

    const paginaLink = (pagina) => '/pagina.html?p=' + encodeURIComponent(tekst(pagina.adres));

    function bouwMenu(instellingen, paginas) {
        const menu = document.getElementById('menu');
        const extra = paginas.filter((pagina) => pagina.in_menu === true && tekst(pagina.adres));
        const punt = (link, naam) => maak('li', {}, maak('a', { href: link }, naam));
        const links = maak('ul', { class: 'nav-links', id: 'menu-links' },
            punt('/index.html#home', 'Home'),
            punt('/leden.html', 'Leden'),
            extra.map((pagina) => punt(paginaLink(pagina), tekst(pagina.titel))),
            punt('#contact', 'Contact'),
            instagram(instellingen, 'nav-insta-icon', 'li'));

        menu.replaceChildren(maak('div', { class: 'logo' },
            foto(instellingen.logo, 'Logo ' + tekst(instellingen.naam), 'logo-img', { bijFout: () => maak('strong', {}, tekst(instellingen.naam)) })));

        // Met extra pagina's past het menu niet meer op een telefoon: dan komt er een knop.
        if (extra.length) {
            const knop = maak('button', { class: 'menu-knop', type: 'button', 'aria-expanded': 'false', 'aria-controls': 'menu-links' }, 'Menu');
            const zet = (open) => {
                menu.classList.toggle('menu-open', open);
                knop.setAttribute('aria-expanded', String(open));
            };
            knop.addEventListener('click', () => zet(!menu.classList.contains('menu-open')));
            links.addEventListener('click', (klik) => { if (klik.target.closest('a')) zet(false); });
            menu.classList.add('met-knop');
            menu.append(knop);
        }
        menu.append(links);
    }

    function instagram(instellingen, klasse, omhulsel) {
        const link = linkje(instellingen.instagram, { class: klasse, 'aria-label': 'Volg ons op Instagram' },
            maak('img', { src: '/assets/overig/Instagram.png', alt: 'Instagram' }));
        return link && (omhulsel ? maak(omhulsel, {}, link) : link);
    }

    function bouwOnderkant(instellingen) {
        const contact = instellingen.contact || {};
        const regel = (label, link, naam) => maak('p', {},
            maak('span', { class: 'contact-label' }, label + ':'), ' ', maak('a', { href: link, class: 'contact-link' }, naam));
        const insta = instagram(instellingen, 'insta-link');

        document.getElementById('contact').replaceChildren(
            maak('h2', {}, tekst(contact.titel) || 'Contact'),
            maak('div', { class: 'contact-details' },
                tekst(contact.email) ? regel('Email', 'mailto:' + tekst(contact.email), tekst(contact.email)) : '',
                ...lijst(contact.telefoons).filter((telefoon) => tekst(telefoon.nummer)).map((telefoon) =>
                    regel(tekst(telefoon.label) || 'Telefoon', 'tel:' + tekst(telefoon.nummer).replace(/[^\d+]/g, ''), tekst(telefoon.nummer)))),
            insta ? maak('div', { class: 'insta-container' }, insta) : '',
            maak('p', { class: 'copyright' }, '© ' + new Date().getFullYear() + ' ' + tekst(instellingen.naam) + '.'));
    }

    function zetHuisstijl(instellingen) {
        const stijl = document.documentElement.style;
        const kleuren = instellingen.kleuren || {};
        const namen = { achtergrond: '--primary-color', vlakken: '--secondary-color', accent: '--accent-color', tekst: '--text-light' };
        for (const [naam, variabele] of Object.entries(namen))
            if (tekst(kleuren[naam]) && CSS.supports('color', kleuren[naam])) stijl.setProperty(variabele, kleuren[naam]);
        if (tekst(instellingen.titel_lettertype)) stijl.setProperty('--titel-font', JSON.stringify(tekst(instellingen.titel_lettertype)));
    }

    // ------------------------------------------------------------------- Start

    // De inhoud komt later dan de pagina, dus springen naar bijvoorbeeld #contact doen we zelf.
    // Als de foto's binnen zijn nog een keer, want die duwen alles naar beneden.
    async function springNaarAnker(inhoud) {
        const doel = location.hash.length > 1 && document.getElementById(decodeURIComponent(location.hash.slice(1)));
        if (!doel) return;
        let zelfGescrold = false;
        for (const soort of ['wheel', 'touchstart', 'keydown', 'mousedown'])
            addEventListener(soort, () => { zelfGescrold = true; }, { once: true, passive: true });
        const spring = () => { if (!zelfGescrold) doel.scrollIntoView({ behavior: 'instant' }); };
        spring();
        const fotos = [...inhoud.querySelectorAll('img:not([loading="lazy"])')].filter((plaatje) => !plaatje.complete);
        await Promise.all(fotos.map((plaatje) => new Promise((klaar) => {
            plaatje.addEventListener('load', klaar);
            plaatje.addEventListener('error', klaar);
        })));
        spring();
    }

    async function start() {
        const inhoud = document.getElementById('inhoud');
        const soort = document.body.dataset.pagina;
        try {
            const [instellingen, extra, eigen] = await Promise.all([
                haal('instellingen'),
                haal('paginas').catch(() => ({})),
                soort === 'extra' ? null : haal(soort),
            ]);
            const paginas = lijst(extra.paginas);
            const naam = tekst(instellingen.naam);
            zetHuisstijl(instellingen);
            bouwMenu(instellingen, paginas);
            bouwOnderkant(instellingen);

            if (soort === 'home') {
                document.title = naam;
                inhoud.replaceChildren(...bouwHome(eigen).filter(Boolean));
            } else if (soort === 'leden') {
                document.title = tekst(eigen.titel) + ' - ' + naam;
                inhoud.replaceChildren(...bouwLeden(eigen).filter(Boolean));
            } else {
                // Werkt met /pagina.html?p=lustrum en ook met het korte adres /lustrum
                const adres = new URLSearchParams(location.search).get('p') || location.pathname.replace(/^\/|\/$/g, '');
                const pagina = paginas.find((kandidaat) => tekst(kandidaat.adres).toLowerCase() === adres.toLowerCase());
                document.title = (pagina ? tekst(pagina.titel) : 'Pagina niet gevonden') + ' - ' + naam;
                inhoud.replaceChildren(...(pagina ? bouwBlokken(pagina.blokken)
                    : [melding('Pagina niet gevonden', 'Deze pagina bestaat niet of is verplaatst.')]));
            }
            if (!inhoud.querySelector('.lied-balk')) inhoud.classList.add('zonder-lied');
        } catch (fout) {
            console.error(fout);
            inhoud.classList.add('zonder-lied');
            inhoud.replaceChildren(melding('Even niet bereikbaar', 'De pagina kan nu niet laden. Probeer het straks opnieuw.'));
        }
        springNaarAnker(inhoud);
    }

    start();
})();
