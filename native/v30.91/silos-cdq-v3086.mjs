// Catalogue séparé, limité aux six nombres réels de cellules de pesage.
const definitions = [
  [
    "silo-3",
    "Balance à silo 3 pattes.pdf",
    "988af97cbd305acbe54d9d498f2cbdc61da023e046dd8523fafc6e28d46b31d5"
  ],
  [
    "silo-4",
    "Balance à silo 4 pattes.pdf",
    "5df77487abe064cdda125c5d281c028f1d90ad90c48cf7ffc19c6c96c35f902a"
  ],
  [
    "silo-5",
    "Balance à silo 5 pattes.pdf",
    "c7bfc4da5f70e8c554c6bb2d62446b49d3f801840f4e1cd31e75b9b37761d118"
  ],
  [
    "silo-6",
    "Balance à silo 6 pattes.pdf",
    "f4a93448b3e2fc96f66eff9452de7ffeadfaa85e07e9b0d27bdca2e7b5aae1ac"
  ],
  [
    "silo-7",
    "Balance à silo 7 pattes.pdf",
    "4276adc12f8e4368185e510dc7a82ba375027153c3ace35c757682c01761dddd"
  ],
  [
    "silo-8",
    "Balance à silo 8 pattes.pdf",
    "2ce4f569733cf95fac041ea10dbe474030f65ac8fffe34f8ad36432c5325c5e7"
  ]
];
export const silos=Object.freeze(definitions.map(([id,name,sha256],i)=>Object.freeze({
  id,name,sha256,family:id,label:String(i+3)+' pattes'
})));
// Ne pas renommer les variantes historiques. Le fichier de départ reste le
// modèle approuvé à quatre points, le nombre se règle ensuite dans le rapport.
export const siloGenerique=Object.freeze({
  ...silos.find(m=>m.id==='silo-4'),genericSilo:true,name:'Balance à silo.pdf',label:'Balance à silo'
});
