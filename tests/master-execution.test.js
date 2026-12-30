import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {assertSonyBiography} from './helpers/personal-preservation.mjs';
import {validateIdentityHTML} from '../scripts/identity-seo-checks.mjs';
const read=p=>readFileSync(p,'utf8');
const pins=JSON.parse(read('tests/fixtures/current-public-protection.json'));
const profile=read('public/sony/index.html');
test('Master execution: current protected public files remain exact and retired Lifeline stays absent',()=>{
 assert.equal(pins.base,'b5c97b2fa09022daf92cc949457670c415d4a9a6');
 assert.ok(Object.keys(pins.files).length>=220);
 for(const [path,hash] of Object.entries(pins.files))assert.equal(createHash('sha256').update(readFileSync(path)).digest('hex'),hash,path);
 assert.equal(existsSync('public/ventures/lifeline/index.html'),false);
});
test('Master execution: biography and approved SEO graph remain intact',()=>{
 assertSonyBiography(profile);
 validateIdentityHTML('/sony/',profile);
});
test('Master execution: no inferred credentials, affiliations or visible alternate name',()=>{
 const data=JSON.parse(profile.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
 const people=data['@graph'].filter(n=>n['@type']==='Person');
 assert.equal(people.length,1);assert.equal(people[0].name,'Sony Alexis');assert.equal(people[0].alternateName,'Sony Holmes');
 for(const key of ['hasCredential','sameAs','alumniOf','award','jobTitle','worksFor','parent','relatedTo'])assert.ok(!(key in people[0]),key+' must not be inferred');
 const media=JSON.parse(read('content/sony/profile-media.json'));
 assert.equal(people[0].image,'https://vitaflexbusinessgroup.com'+media.social.src);
 assert.ok(!profile.split('<body')[1].includes('Sony Holmes'));
 assert.doesNotMatch(JSON.stringify(data),/Austin Holmes|Greenbox|Liberty|bizprofile|facebook|instagram/i);
});
