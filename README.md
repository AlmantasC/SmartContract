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
