# Išmaniosios sutarties ir DApp projektas

## Versija

- v0.1 – modelis, vietinis Ethereum tinklas, Solidity sutartis ir automatiniai testai.
- Verslo modelis: prekių pirkimas ir pristatymas su mokėjimo eskrou.

## Projekto tikslas

Šis projektas įgyvendina paprastą prekybos procesą, kuriame pardavėjas parduoda vieną prekę, pirkėjas sumoka ETH į sutartį, pardavėjas paskiria kurjerį, kurjeris patvirtina siuntimo eigą, o pirkėjas patvirtina gavimą. Tik po gavimo patvirtinimo pardavėjas gali atsiimti mokėjimą.

## Dalyviai ir teisės

| Paskyra | Teisė |
|---|---|
| Pardavėjas | sukuria sutartį diegimo metu, paskiria kurjerį, atsiima mokėjimą po gavimo patvirtinimo |
| Pirkėjas | moka tiksliai nustatytą kainą, atšaukia prieš patvirtinimą ir patvirtina pristatymą |
| Kurjeris | pažymi, kad siunta pradėta vežti |
| Svetimas adresas | negali keisti proceso ar atsiimti svetimo mokėjimo |

## Proceso būsenos

`Created -> Paid -> Confirmed -> InTransit -> Delivered -> Completed`

Alternatyvi būsena: `Paid -> Cancelled`.

Pirkėjas gali atšaukti užsakymą tik tuo metu, kai mokėjimas sumokėtas, bet pardavėjas dar jo nepatvirtino. Po patvirtinimo atšaukimas draudžiamas. Mokėjimas grąžinamas automatiškai per tą pačią atšaukimo transakciją.

## Taisyklės ir apribojimai

- Mokėjimo suma turi sutapti su sutartyje nurodyta `price` reikšme.
- Pardavėjas negali pirkti savo paties prekės.
- Pardavėjas negali paskirti savęs ar pirkėjo kurjeriu.
- Kiekvieną būsenos keitimo funkciją gali kviesti tik tam tikra paskyra.
- Veiksmai neleistinais būsenos etapuose atmetami.
- Mokėjimas atsiimamas tik vieną kartą.
- Sutartis registruoja svarbius procesų įvykius.
- Sutartis negali fiziškai patikrinti pristatymo; ji remiasi kurjerio ir pirkėjo paskyrų patvirtinimais.
- Jei kuri nors šalis neįvykdo savo veiksmo, sutartis neapibrėžia automatinio termino ar ginčų sprendimo. Šie mechanizmai nėra v0.1 dalis.

## Sekų diagrama

```mermaid
sequenceDiagram
    actor Seller as Pardavėjas
    actor Buyer as Pirkėjas
    actor Courier as Kurjeris
    participant Contract as EscrowMarketplace

    Seller->>Contract: deploy(productName, price)
    Contract-->>Seller: Created
    Buyer->>Contract: purchase() + exact ETH
    Contract-->>Buyer: Purchased event
    Contract-->>Contract: status = Paid
    Seller->>Contract: confirmOrder(courier)
    Contract-->>Contract: status = Confirmed
    Courier->>Contract: markInTransit()
    Contract-->>Contract: status = InTransit
    Buyer->>Contract: confirmDelivery()
    Contract-->>Contract: status = Delivered
    Seller->>Contract: withdrawPayment()
    Contract-->>Seller: ETH transfer
    Contract-->>Contract: status = Completed

    opt Pirkėjas atšaukia prieš patvirtinimą
        Buyer->>Contract: cancelOrder()
        Contract-->>Buyer: ETH refund
        Contract-->>Contract: status = Cancelled
    end
```

## Naudotos priklausomybės

- Node.js 26.14.0
- npm 11.21.3
- Hardhat 2.28.0
- ethers.js 6.14.4
- Solidity 0.8.24
- Hardhat Toolbox 5.0.0

## Paleidimas

### 1. Įdiegti priklausomybes

```powershell
npm install
```

### 2. Kompiliuoti sutartį

```powershell
npm run compile
```

### 3. Paleisti vietinį Ethereum tinklą

```powershell
npm run node
```

Šis tinklas naudoja RPC adresą `http://127.0.0.1:8545` ir chain ID `31337`.

### 4. Įdiegti sutartį naujame terminale

```powershell
npm run deploy:localhost
```

Diegimo metu naudojama Hardhat paskyra 0 kaip pardavėjas, vienos Ether kainos sutartis ir produktas „Lithuanian wool jacket“. Paskyras 1, 2 ir 3 galima panaudoti kaip pirkėjo, kurjerio ir svetimo adresą testuose.

### 5. Paleisti testus

```powershell
npm test
```

## Automatiniai testai

Testavimo rinkinyje patikrinama:

- sėkminga pagrindinio proceso eiga;
- svetimo adreso bandymas patvirtinti užsakymą;
- neteisinga mokėjimo suma;
- atšaukimas su grąžinimu;
- atšaukimo draudimas po patvirtinimo;
- kurjerio veikimas prieš paskyrimą;
- mokėjimo atsiėmimo pakartojimas;
- pakartotas pirkimas.

## v0.2 – DApp ir MetaMask

V0.2 prideda vietinę interneto sąsają, kuri skaito sutarties būseną ir vykdo visas pagrindinio proceso bei atšaukimo transakcijas per MetaMask.

### DApp funkcijos

- MetaMask paskyros prijungimas ir aktyvios paskyros rodymas.
- Vietinio Hardhat tinklo `31337` tikrinimas ir aiškus įspėjimas kitam tinklui.
- Sutarties adresas iš `frontend/src/deployment.json`, o ABI iš `frontend/src/abi.json`.
- Prekės, kainos, pirkėjo, pardavėjo, kurjerio ir būsenos skaitymas iš sutarties.
- Pirkimo, atšaukimo, užsakymo patvirtinimo su kurjeriu, siuntimo, gavimo patvirtinimo ir mokėjimo atsiėmimo mygtukai.
- Laukiamos ir patvirtintos transakcijos, piniginės atmetimo/prašymo klaidų bei paskyros/tinklo pokyčių apdorojimas.

### GUI ir sutarties funkcijų susiejimas

| GUI veiksmas | Sutarties funkcija |
|---|---|
| Purchase | `purchase()` |
| Cancel & refund | `cancelOrder()` |
| Confirm order & assign courier | `confirmOrder(address)` |
| Mark in transit | `markInTransit()` |
| Confirm delivery | `confirmDelivery()` |
| Withdraw payment | `withdrawPayment()` |
| Order details refresh | `getOrder()` |

### Paleisti v0.2 iš naujo

1. Įdiekite priklausomybes:

```powershell
npm install
```

2. Paleiskite vietinį Ethereum tinklą:

```powershell
npm run node
```

3. Naujame terminale įdiekite sutartį ir atnaujinkite DApp adresą bei ABI:

```powershell
npm run compile
npm run deploy:localhost
```

4. Paleiskite DApp:

```powershell
npm run dev
```

Atverkite `http://127.0.0.1:5173/` ir spauskite **Connect & open order**. DApp automatiškai paprašys MetaMask pridėti arba pasirinkti vietinį tinklą, prisijungti paskyra ir atverti įdiegtą užsakymą.

MetaMask vietinio tinklo parametrai (jei konfigūruojate rankiniu būdu):

- Network name: `Hardhat Local`
- RPC URL: `http://127.0.0.1:8545`
- Chain ID: `31337`
- Currency symbol: `ETH`

Į MetaMask importuokite Hardhat testines paskyras tik vietiniam demonstravimui. Naudokite:

- `0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266` kaip pardavėją.
- `0x70997970C51812dc3A010C7d01b50e0d17dc79C8` kaip pirkėją.
- `0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC` kaip kurjerį.

DApp automatiškai naudoja adresą iš `frontend/src/deployment.json`; diegiant iš naujo `npm run deploy:localhost` atnaujina adresą ir ABI.

### v0.2 rankinis MetaMask testas

Atlikite šiuos patikrinimus:

1. Prisijunkite MetaMask ir įsitikinkite, kad rodomas vietinis tinklas bei paskyros adresas.
2. Paskyra 1 nupirkite produktą lygiaverte 1 ETH transakcija.
3. Paskyra 0 patvirtinkite užsakymą ir įveskite paskyros 2 adresą kaip kurjerį.
4. Paskyra 2 pažymėkite siuntą kaip išsiuntą.
5. Paskyra 1 patvirtinkite pristatymą.
6. Paskyra 0 atsiimkite mokėjimą.
7. Pakeiskite MetaMask paskyrą ir įsitikinkite, kad mygtukai bei paskyros informacija atnaujinami.
8. Atsisakykite vienos transakcijos MetaMask lange ir įsitikinkite, kad sąsaja rodo suprantamą atšaukimo pranešimą.
9. Alternatyviai atšaukite užsakymą kaip pirkėjas prieš pardavėjo patvirtinimą ir patikrinkite grąžinimą.

Automatiniai sutarties testai ir v0.1 sėkmės kriterijai lieka aktyvūs:

```powershell
npm test
npm run build
```

## v0.3 – DI peržiūra ir patobulinimai

V0.3 pradėta nuo išsaugotos `v0.2` žymos atskiroje `v0.3` šakoje. Palyginimui naudotas tas pats Hardhat testų rinkinys ir tie patys testų pradiniai nustatymai: kiekvienas testas diegia naują sutartį, o kaina, rolės ir vietinis tinklas nekinta.

### DI peržiūros žurnalas

Naudotas įrankis: **ChatGPT (OpenAI, GPT-6 Luna)**.

Peržiūros užklausų santrauka:

1. „Peržiūrėk escrow sutarties testus: rask trūkstamus dalyvių teisių, veiksmų sekos ir lėšų apskaitos neigiamus atvejus. Siūlyk testus, kurie įrodo, kad po atmestos transakcijos būsena ir sutarties balansas nepakinta.“
2. „Peržiūrėk MetaMask DApp paskyros/tinklo įvykius ir transakcijų klaidų apdorojimą. Nurodyk, kaip aiškiai atskirti vartotojo atmetimą, netinkamą tinklą ir nepasiekiamą vietinį RPC bei saugiai išjungti veiksmus, kai grandinės duomenų negalima patikrinti.“

Pritaikyti patobulinimai:

- Pridėti penki testai, apimantys pardavėjo pirkimą, netinkamo kurjerio paskyrimą, svetimo pristatymo patvirtinimą, kurjerio bandymą atsiimti pardavėjo mokėjimą ir atšaukto užsakymo tęsimą.
- Neigiamuose testuose papildomai tikrinama proceso būsena ir escrow balansas, todėl įrodyta, kad atmetimas neperkelia lėšų ir nekeičia proceso.
- DApp aiškiau praneša apie MetaMask užklausos atmetimą, jau vykdomą MetaMask užklausą, atjungtą piniginę, netinkamą tinklą ir nepasiekiamą Hardhat RPC.
- Pakeitus MetaMask paskyrą ar tinklą, DApp atnaujina signer, tinklo būseną ir veiksmų prieinamumą. Jei RPC ar sutarties būsenos nuskaitymas nepavyksta, būseną keičiantys mygtukai išjungiami.

Automatinio RPC ar transakcijos pakartojimo nepridėjau: neaiškios baigties atveju pakartojimas galėtų suklaidinti naudotoją arba pakartoti būseną keičiančią operaciją. Vietoj to sąsaja paaiškina, kaip atkurti ryšį, ir leidžia naudotojui pačiam nuspręsti, ar bandyti dar kartą.

### v0.2 ir v0.3 palyginimas

| Sritis | v0.2 (išsaugota žyma) | v0.3 |
|---|---|---|
| Sutarties testai | 8 testai; sėkminga eiga, pirkimas, atšaukimas, bazinės teisės ir pakartotinis išmokėjimas | Tie patys pagrindiniai scenarijai ir 5 nauji neleistinų veiksmų / apskaitos testai; 13/13 praeina |
| Atmestos operacijos | Dalis testų tikrino būseną | Nauji testai tikrina ir būseną, ir likusį escrow balansą |
| MetaMask klaidos | Bendras klaidos tekstas; paskyros/tinklo pokyčių apdorojimas | Suprantamos klaidos pagal priežastį, atnaujinamas signer, išjungiami veiksmai, kai grandinė nepasiekiama |
| Sutarties logika | Pradinė verslo logika | Solidity logika nepakeista: peržiūra nerado pagrindo keisti esamų perėjimų, o trūkusi apsauga patikrinta papildomais testais |

Pagrindinių aštuonių testų scenarijai išlaikyti palyginami, o papildomi testai yra v0.3 išplėtimas. Vienoje švarioje Hardhat aplinkoje po pakeitimų: `npm test` – **13 passing**, `npm run build` – sėkmingas.

### Rankinis MetaMask patikrinimas

Automatinis build ir sutarties testai nepakeičia naršyklės MetaMask patikrinimo. Prieš galutinį pateikimą rankiniu būdu patikrinkite:

1. Atmesti MetaMask transakcijos patvirtinimą – turi būti parodyta, kad naudotojas atmetė užklausą, o ne sėkmė.
2. Pakeisti aktyvią paskyrą – rodomas adresas ir leidžiami mygtukai turi atitikti naują rolę.
3. Sustabdyti vietinį Hardhat node ir atnaujinti duomenis – turi būti parodytas RPC neprieinamumo paaiškinimas, o veiksmai išjungiami.
4. Grąžinti tinkamą `Hardhat Local (31337)` tinklą ir node, tada atnaujinti duomenis.
