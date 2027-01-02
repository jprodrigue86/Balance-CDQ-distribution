// Les PDF embarqués des lots 30.48 (51933287286) et 30.49 (51983434065)
// ont été comparés octet par octet. Seuls /ModDate, /CreationDate ou le
// second élément de /ID diffèrent. Les deux empreintes complètes de
// chaque famille sont vérifiées dans les catalogues Android et PC.
// Cet index ne remplace pas le contrôle des octets du modèle local.
const paires = new Map([
  ['camion', ['7a5874409611057f2fb1f4a8cacf4a4b27c523324660b408e2fb23ae09f7582a', 'c319909155d96972ffbb2f91038b3d87b720bccd15f75a843c08c681d87e37e6']],
  ['chariot', ['317ef6c5d5ba8980451c9939c2a532a89f4c0e96817860347a79665581895315', '529d3553db44953562b86f77cb6d28d80515b467aa562d886e38c5733e43a33f']],
  ['convoyeur', ['62d33e7873d24322124f4eaaafbe29f928e80ff32709192ce1190fb5a3789b26', 'c7dca275e0d65584db8fa54d0f2cd8a9b0de09383b00619fb83cc52711ad7705']],
  ['cuve4', ['2a5d33d53f390e85ce91b18c3c515b4527910effdbad2b9ba71da4032bff389e', 'af20e897adbcf5e79251883af674488716b329a23d67c9fa4d4ad2fe6261b1cb']],
  ['multitete', ['0e48108aa73a687213fd9bd9ac1a4a07a939e743a441271c391044bcf4ed8149', 'f7b549ea6c9927e7cd93393df90a090be6e6362a0259afe6c5caabf7ac05347e']],
  ['plancher', ['9400c2a3937e94e26f4609ab07c3f182ac1546bb35ec4d69a521b1a3fc8856ec', '8236caa452f984b6e66937fae706ecff87996a0c5b040f138b14c324892bf81b']],
  ['poids', ['6897bc3c4e59e17854675fc5f2ff487d57637025099a2848a2a77375426b3d6c', 'c9ea1e92733700270567df3b25b1b38fe2a439a66659310ac9f9a4a422219d18']],
  ['precision', ['cf24288b01f6596de2d37b80eff70a16579a1be8ffc7b8d649d9eb0b73368d19', 'fd184d3387aa600c457a98093451c1f8819395356ec573f5bb68e3e523713575']],
  ['suspendue', ['35f8bc39637e9d16a57ca64154c27a4e579f4e8346fb8710d02da3492ba0087d', 'a8e946898a0b539845c96d461859989f0a9ad1e7479cd5e6608f5f1927b90fd9']],
  ['table', ['ff10601998267e84a050151d80760437c217bf88e64b4299e42b150abc90aa4d', 'babc84eb417ee61286ed416d2eb0bdec9d42c5e00883808c30c1bfa1aee66554']],
  ['trackscale', ['1c1e2a2e4823bfaacaffaba2420deefed9fbeda15a758ef87b6b5e0205d91a63', '4a19cf7997e3bc28cf4812ba602e59b5a548b294a989785127b1d9e497f4cfaa']],
  ['train', ['e83ccdd88150d62c018b873204cebe883a3f9682389abffba91cf1afc26881a7', 'c42e9d423535ac38b1bd530b941a16c9863571ae9b260414656a89ee98311515']],
  ['tremie4', ['15ad166f7e0b74836f0c677afc8e22abcae062c15dbfff3bcb9f501e5b69f21b', '1c88057ef8d315a35d99d1393465cb7f03c0361af268550e6691c56e6aaaa65d']],
]);

export function modeleJumele(family, sha256) {
  const paire = paires.get(family);
  if (!paire) return '';
  if (sha256 === paire[0]) return paire[1];
  if (sha256 === paire[1]) return paire[0];
  return '';
}
