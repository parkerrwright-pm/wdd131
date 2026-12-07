import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile, mkdtemp, mkdir, cp, rm, access, writeFile} from 'node:fs/promises';
import {resolve, dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {tmpdir} from 'node:os';
import {buildDeliveryPages, productionBase, validateCoverage} from '../scripts/build-delivery-pages.mjs';
import {supportedZipCodes, deliveryAreas, getDeliveryAreasForZip} from '../scripts/delivery-checker.js';
import {initializeDeliveryChecker} from '../scripts/delivery-checker-ui.js';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const read=path=>readFile(resolve(root,path),'utf8');
const data=JSON.parse(await read('data/service-areas.json'));
const manifest=JSON.parse(await read('delivery/generated-manifest.json'));
const expected=JSON.parse(await read('tests/expected-delivery-zips.json'));
const exists=async path=>access(path).then(()=>true,()=>false);
async function tempProject() {
    const dir=await mkdtemp(resolve(tmpdir(),'macroplate-delivery-'));
    for(const folder of ['data','templates'])await cp(resolve(root,folder),resolve(dir,folder),{recursive:true});
    return dir;
}

test('coverage matches 37 localities, three service regions and the original 51 ZIPs',()=>{
    validateCoverage(data);
    assert.equal(data.regions.length,3);
    assert.deepEqual(data.regions.map(r=>r.localities.length),[23,8,6]);
    assert.deepEqual(deliveryAreas.filter(a=>a.kind==='region').map(a=>a.zipCodes.length),[39,6,6]);
    assert.equal(deliveryAreas.length,40);
    assert.deepEqual(supportedZipCodes,expected);
    assert.equal(new Set(supportedZipCodes).size,51);
});
test('shared ZIPs return every locality plus the correct region without expanding coverage',()=>{
    for(const [zip,names] of [['84096',['Herriman','Riverton']],['84003',['American Fork','Highland']],['84062',['Cedar Hills','Pleasant Grove']],['84087',['West Bountiful','Woods Cross']],['84121',['Brighton','Cottonwood Heights','Holladay','Murray']]]) {
        const matches=getDeliveryAreasForZip(zip);
        assert.deepEqual(matches.filter(a=>a.kind==='locality').map(a=>a.name).sort(),names.sort());
        assert.equal(matches.filter(a=>a.kind==='region').length,1);
    }
    assert.deepEqual(getDeliveryAreasForZip('84601'),[]);
    assert.deepEqual(getDeliveryAreasForZip('84096-1234'),[]);
});
test('all 41 local pages have complete distinct HTML and deliberately deferred SEO',async()=>{
    assert.equal(manifest.files.length,41);
    const titles=new Set(),descriptions=new Set();
    for(const file of manifest.files) {
        const html=await read(`delivery/${file}`);
        assert.equal((html.match(/<h1\b/g)||[]).length,1,file);
        assert.match(html,/<img\b[^>]*\bloading="lazy"/,file);
        assert.match(html,/<meta name="robots" content="noindex,follow">/);
        assert.doesNotMatch(html,/rel="canonical"|\{\{\w+\}\}/);
        assert.match(html,/Standard delivery: \$10 per delivery/);
        assert.equal((html.match(/class="delivery-fee"/g)||[]).length,1,file);
        assert.match(html,/<h2 id="delivery-title">Check your ZIP code<\/h2>/);
        assert.ok(html.indexOf('class="delivery-fee"') > html.indexOf('id="delivery-toast"'),file);
        assert.match(html,/<details class="delivery-areas"><summary>Browse /);
        assert.doesNotMatch(html,/<details[^>]*\bopen\b|delivery-next|Check any ZIP code against our current service area/);
        const slug=file.split('/')[0];
        if(file!=='index.html') {
            const area=data.regions.find(r=>r.slug===slug)||data.regions.flatMap(r=>r.localities).find(a=>a.slug===slug);
            assert.ok(html.includes(`<summary>Browse ${area.name} delivery coverage</summary>`),file);
            const zips=area.zipCodes||[...new Set(area.localities.flatMap(a=>a.zipCodes))].sort();
            const list=html.match(/<ul class="delivery-zips">(.*?)<\/ul>/)[1];
            assert.deepEqual([...list.matchAll(/<li>(\d{5})<\/li>/g)].map(m=>m[1]),zips,file);
        }
        assert.match(html,/Supported|supported/);
        titles.add(html.match(/<title>(.*?)<\/title>/)[1]);
        descriptions.add(html.match(/<meta name="description" content="(.*?)">/)[1]);
    }
    assert.equal(titles.size,41);assert.equal(descriptions.size,41);
    assert.equal(await exists(resolve(root,'delivery-sitemap.xml')),false);
    const north=await read('delivery/northern-utah-county/index.html');
    assert.match(north,/rather than all of Utah County/);
    assert.doesNotMatch(north,/>84601</);
    assert.match(await read('delivery/southern-davis-county/index.html'),/rather than all of Davis County/);
});
test('generated navigation, region links and assets resolve under a nested project path',async()=>{
    for(const file of manifest.files) {
        const directory=dirname(resolve(root,'delivery',file));
        const html=await read(`delivery/${file}`);
        for(const [,href] of html.matchAll(/(?:href|src)="([^"]+)"/g)) {
            if (/^https?:/.test(href))continue;
            const path=href.split(/[?#]/)[0];
            if (!path)continue;
            const destination=resolve(directory,path,path.endsWith('/')?'index.html':'');
            assert.equal(await exists(destination),true,`${file}: ${href}`);
        }
    }
    assert.match(await read('index.html'),/href="delivery\/"/);
    assert.match(await read('nutrition-tools.html'),/href="delivery\/"/);
});
test('production requires a public HTTPS base and produces independent canonicals/sitemap',async()=>{
    for(const url of ['', 'http://example.org/project/', 'https://localhost/project/', 'https://127.0.0.1/project/', 'https://192.168.1.1/', 'https://foo.local/', 'https://example.org/project/?x=1'])assert.throws(()=>productionBase(url));
    const dir=await tempProject();
    try {
        await assert.rejects(buildDeliveryPages({rootDir:dir,production:true}));
        assert.equal(await exists(resolve(dir,'delivery')),false);
        const base='https://parkerrwright-pm.github.io/wdd131/project/';
        await buildDeliveryPages({rootDir:dir,production:true,siteUrl:base});
        const herriman=await readFile(resolve(dir,'delivery/herriman/index.html'),'utf8');
        assert.ok(herriman.includes(`rel="canonical" href="${base}delivery/herriman/"`));
        assert.doesNotMatch(herriman,/noindex/);
        const sitemap=await readFile(resolve(dir,'delivery-sitemap.xml'),'utf8');
        assert.equal((sitemap.match(/<loc>/g)||[]).length,41);
        assert.ok(sitemap.includes(`${base}delivery/northern-utah-county/`));
        await buildDeliveryPages({rootDir:dir});
        assert.equal(await exists(resolve(dir,'delivery-sitemap.xml')),false);
    } finally {await rm(dir,{recursive:true,force:true});}
});
test('rebuilding is deterministic and removes only stale generated HTML',async()=>{
    const dir=await tempProject();
    try {
        await buildDeliveryPages({rootDir:dir});
        const before=await readFile(resolve(dir,'delivery/herriman/index.html'),'utf8');
        await buildDeliveryPages({rootDir:dir});
        assert.equal(await readFile(resolve(dir,'delivery/herriman/index.html'),'utf8'),before);
        const changed=structuredClone(data);
        changed.regions[0].localities.find(a=>a.slug==='herriman').slug='herriman-updated';
        await writeFile(resolve(dir,'data/service-areas.json'),JSON.stringify(changed));
        await writeFile(resolve(dir,'delivery/notes.txt'),'keep');
        await buildDeliveryPages({rootDir:dir});
        assert.equal(await exists(resolve(dir,'delivery/herriman/index.html')),false);
        assert.equal(await exists(resolve(dir,'delivery/herriman-updated/index.html')),true);
        assert.equal(await readFile(resolve(dir,'delivery/notes.txt'),'utf8'),'keep');
        const invalid=structuredClone(data);invalid.regions[0].localities[0].zipCodes=['bad'];
        assert.throws(()=>validateCoverage(invalid));
    } finally {await rm(dir,{recursive:true,force:true});}
});
test('ZIP checker presents all matching page links, clears stale links and preserves failures',()=>{
    const element=()=>({children:[],handlers:{},hidden:true,dataset:{},value:'',textContent:'',
        addEventListener(name,fn){this.handlers[name]=fn;},
        append(...children){this.children.push(...children);},replaceChildren(){this.children=[];},
        setAttribute(){},removeAttribute(){},blur(){},focus(){},scrollIntoView(){this.scrolled=true;}});
    const ids=['delivery-form','delivery-zip','delivery-toast','delivery-icon','delivery-message','delivery-area-links','delivery-dismiss'];
    const nodes=Object.fromEntries(ids.map(id=>[id,element()]));
    initializeDeliveryChecker({querySelector:s=>nodes[s.slice(1)],createElement:element},{setTimeout:fn=>fn()});
    const submit=zip=>{nodes['delivery-zip'].value=zip;nodes['delivery-form'].handlers.submit({preventDefault(){}});};
    submit('84096');assert.equal(nodes['delivery-toast'].dataset.state,'success');
    const links=nodes['delivery-area-links'].children[1].children.map(item=>item.children[0]);
    assert.deepEqual(links.map(a=>a.textContent).sort(),['Herriman','Riverton','Salt Lake County']);
    for(const link of links)assert.match(link.href,/\/delivery\/[a-z-]+\/$/);
    assert.match(nodes['delivery-message'].textContent,/\$10 per delivery/);
    submit('99999');assert.equal(nodes['delivery-area-links'].hidden,true);
    assert.equal(nodes['delivery-area-links'].children.length,0);
    assert.match(nodes['delivery-message'].textContent,/double-check/);
    submit('123');assert.match(nodes['delivery-message'].textContent,/5-digit/);
    submit('84003');nodes['delivery-zip'].handlers.input();assert.equal(nodes['delivery-toast'].hidden,true);
});

test('directory area list starts collapsed behind the browse disclosure',async()=>{
    const html=await read('delivery/index.html');
    assert.match(html,/<details class="delivery-areas"><summary>Browse all delivery areas<\/summary><div id="delivery-areas">/);
    assert.doesNotMatch(html,/<details[^>]*\bopen\b/);
    assert.match(html,/href=".\/herriman\/"/);
    assert.match(html,/href=".\/northern-utah-county\/"/);
});
