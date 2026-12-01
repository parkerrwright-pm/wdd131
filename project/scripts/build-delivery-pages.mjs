import { readFile, writeFile, mkdir, unlink } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isIP } from 'node:net';

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const escape = text => String(text).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const unique = values => [...new Set(values)].sort();

export function validateCoverage(data) {
    if (!Number.isFinite(data.deliveryFee) || data.deliveryFee < 0 || !data.regions?.length) throw Error('Provide a delivery fee and regions.');
    const slugs = new Set();
    const check = area => {
        if (!area.name || !area.summary || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(area.slug) || slugs.has(area.slug)) throw Error('Area names, summaries and unique safe slugs are required.');
        slugs.add(area.slug);
    };
    for (const region of data.regions) {
        check(region);
        if (!region.localities?.length) throw Error('Regions must contain localities.');
        for (const area of region.localities) {
            check(area);
            if (!area.zipCodes?.length || area.zipCodes.some(zip => !/^\d{5}$/.test(zip)) || new Set(area.zipCodes).size !== area.zipCodes.length) throw Error('Use unique five-digit ZIP codes for each locality.');
        }
    }
}

export function productionBase(value) {
    try {
        const url = new URL(value);
        const host = url.hostname;
        if (url.protocol !== 'https:' || !host.includes('.') || isIP(host) || host === 'localhost' || /\.(localhost|local|test|invalid|example)$/.test(host) || host.includes(':') || url.username || url.password || url.search || url.hash) throw Error();
        url.pathname = url.pathname.replace(/\/*$/, '/');
        return url.href;
    } catch {
        throw Error('Production requires --site-url with a verified public HTTPS site base, including its project path.');
    }
}

export async function buildDeliveryPages({rootDir = projectRoot, production = false, siteUrl = ''} = {}) {
    // Validate all inputs before writing any output.
    const base = production ? productionBase(siteUrl) : '';
    const data = JSON.parse(await readFile(resolve(rootDir, 'data/service-areas.json'), 'utf8'));
    validateCoverage(data);
    const template = await readFile(resolve(rootDir, 'templates/delivery-page.html'), 'utf8');
    const checker = await readFile(resolve(rootDir, 'templates/delivery-checker.html'), 'utf8');
    const localities = data.regions.flatMap(region => region.localities.map(area => ({...area, regionSlug: region.slug, regionName: region.name})));
    const regions = data.regions.map(region => ({...region, zipCodes: unique(region.localities.flatMap(area => area.zipCodes))}));
    const zips = unique(localities.flatMap(area => area.zipCodes));
    const areaLink = (area, prefix = '../') => `<a href="${prefix}${escape(area.slug)}/">${escape(area.name)}</a>`;
    const zipList = list => `<ul class="delivery-zips">${list.map(zip => `<li>${escape(zip)}</li>`).join('')}</ul>`;
    const localityCards = (areas, prefix = '../') => `<ul class="delivery-area-grid">${areas.map(area => `<li><h3>${areaLink(area, prefix)}</h3><p>Supported ZIP${area.zipCodes.length > 1 ? 's' : ''}: ${area.zipCodes.map(escape).join(', ')}</p></li>`).join('')}</ul>`;
    const breadcrumb = (name, region) => `<a href="../../index.html">Home</a><span aria-hidden="true">/</span><a href="../">Delivery areas</a><span aria-hidden="true">/</span>${region ? areaLink(region) + '<span aria-hidden="true">/</span>' : ''}<span aria-current="page">${escape(name)}</span>`;
    const sharedCoverage = area => {
        const shared = area.zipCodes.map(zip => ({zip, others: localities.filter(other => other.slug !== area.slug && other.zipCodes.includes(zip))})).filter(item => item.others.length);
        return shared.length ? `<h3>Shared ZIP coverage</h3><p>ZIP codes do not uniquely identify a city. Our service list also includes:</p><ul>${shared.map(item => `<li>${item.zip}: ${item.others.map(other => areaLink(other)).join(', ')}.</li>`).join('')}</ul>` : '';
    };
    const pages = [{
        file:'index.html', root:'../', title:'Meal Prep Delivery Areas in Utah', heading:'Our Utah Meal Prep Delivery Areas',
        description:`Explore Macro Plate delivery in ${localities.length} cities and communities across Salt Lake County, Northern Utah County and Southern Davis County. $${data.deliveryFee} delivery.`,
        summary:'Macro Plate Meal Prep currently delivers throughout Salt Lake County, Northern Utah County, and Southern Davis County. Explore the supported cities, and ZIP codes below.',
        coverageLabel:'Browse all delivery areas',
        breadcrumbs:'<a href="../index.html">Home</a><span aria-hidden="true">/</span><span aria-current="page">Delivery areas</span>',
        coverage:`<p class="delivery-coverage-note">Service is based on the ZIP codes listed here. The Northern Utah County and Southern Davis County regions do not include their entire counties.</p>${regions.map(region => `<section><h2>${areaLink(region, './')}</h2><p>${escape(region.summary)}</p>${localityCards(region.localities, './')}</section>`).join('')}`
    }];
    for (const region of regions) {
        pages.push({
            file:`${region.slug}/index.html`, root:'../../', title:`Meal Prep Delivery in ${region.name}`, heading:`Meal Prep Delivery in ${region.name}`,
            description:`See Macro Plate's supported ${region.name} communities and ${region.zipCodes.length} delivery ZIP codes. Standard delivery is $${data.deliveryFee} per delivery.`,
            summary:region.summary, breadcrumbs:breadcrumb(region.name), coverageLabel:`Browse ${region.name} delivery coverage`,
            coverage:`<section><h2>Supported cities and communities</h2><p>We support ${region.localities.length} listed localities in this service region.</p>${localityCards(region.localities)}</section><section><h2>Supported ZIP codes in ${escape(region.name)}</h2>${zipList(region.zipCodes)}</section>`
        });
    }
    for (const area of localities) {
        const region = regions.find(item => item.slug === area.regionSlug);
        pages.push({
            file:`${area.slug}/index.html`, root:'../../', title:`Meal Prep Delivery in ${area.name}, Utah`, heading:`Meal Prep Delivery in ${area.name}, Utah`,
            description:`Macro Plate delivers to ${area.name}, Utah through ZIP${area.zipCodes.length > 1 ? 's' : ''} ${area.zipCodes.join(', ')} in our ${region.name} service area. $${data.deliveryFee} delivery.`,
            summary:area.summary, breadcrumbs:breadcrumb(area.name, region), coverageLabel:`Browse ${area.name} delivery coverage`,
            coverage:`<section><h2>Supported ZIP codes for ${escape(area.name)}</h2>${zipList(area.zipCodes)}<p>These are the ZIP codes assigned to ${escape(area.name)} in our current service list. Delivery support follows the listed ZIPs rather than an assumed city boundary.</p>${sharedCoverage(area)}</section><section><h2>Explore ${escape(region.name)} coverage</h2><p>${areaLink(region)} lists all supported cities, communities, and ZIP codes in this region.</p></section>`
        });
    }
    const output = resolve(rootDir, 'delivery');
    let previous = [];
    try { previous = JSON.parse(await readFile(resolve(output, 'generated-manifest.json'), 'utf8')).files; }
    catch (error) { if (error.code !== 'ENOENT') throw error; }
    const files = pages.map(page => page.file);
    for (const file of previous) {
        if (!files.includes(file) && /^(?:[a-z0-9-]+\/)?index\.html$/.test(file)) {
            await unlink(resolve(output, file)).catch(error => {if (error.code !== 'ENOENT') throw error;});
        }
    }
    for (const page of pages) {
        const route = `delivery/${page.file.replace(/index\.html$/, '')}`;
        const seo = production ? `<link rel="canonical" href="${escape(new URL(route, base).href)}">` : '<meta name="robots" content="noindex,follow">';
        const values = {
            ...page,
            coverageLabel:escape(page.coverageLabel),
            title:escape(page.title), heading:escape(page.heading), description:escape(page.description), summary:escape(page.summary), seo, fee:escape(data.deliveryFee), checker
        };
        const html = template.replace(/\{\{(\w+)\}\}/g, (_, key) => {
            if (!(key in values)) throw Error(`Unknown template value: ${key}`);
            return values[key];
        });
        const destination = resolve(output, page.file);
        await mkdir(dirname(destination), {recursive:true});
        await writeFile(destination, html);
    }
    const deliveryAreas = [...regions.map(region => ({name:region.name, slug:region.slug, kind:'region', zipCodes:region.zipCodes})), ...localities.map(area => ({name:area.name, slug:area.slug, kind:'locality', regionSlug:area.regionSlug, zipCodes:area.zipCodes}))];
    const module = `// Generated by build-delivery-pages.mjs. Edit data/service-areas.json instead.\nexport const deliveryFee = ${data.deliveryFee};\nexport const supportedZipCodes = ${JSON.stringify(zips, null, 4)};\nexport const deliveryAreas = ${JSON.stringify(deliveryAreas, null, 4)};\nexport function getDeliveryAreasForZip(zip) {\n    return deliveryAreas.filter(area => area.zipCodes.includes(zip));\n}\n`;
    await mkdir(resolve(rootDir,'scripts'), {recursive:true});
    await writeFile(resolve(rootDir,'scripts/delivery-checker.js'), module);
    await writeFile(resolve(output,'generated-manifest.json'), JSON.stringify({files}, null, 2)+'\n');
    const sitemap = resolve(rootDir, 'delivery-sitemap.xml');
    if (production) {
        const urls = pages.map(page => new URL(`delivery/${page.file.replace(/index\.html$/, '')}`, base).href);
        await writeFile(sitemap, `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(url => `  <url><loc>${escape(url)}</loc></url>`).join('\n')}\n</urlset>\n`);
    } else {
        await unlink(sitemap).catch(error => {if (error.code !== 'ENOENT') throw error;});
    }
    return {pages:pages.length, localities:localities.length, regions:regions.length, zipCodes:zips.length};
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    const args = process.argv.slice(2);
    const production = args.includes('--production');
    const siteIndex = args.indexOf('--site-url');
    const siteUrl = siteIndex < 0 ? '' : args[siteIndex + 1];
    try {
        const result = await buildDeliveryPages({production, siteUrl});
        console.log(`Generated ${result.pages} delivery pages: ${result.localities} localities, ${result.regions} regions, ${result.zipCodes} supported ZIP codes (${production ? 'production' : 'local noindex'}).`);
    } catch (error) {
        console.error(error.message);
        process.exitCode = 1;
    }
}
