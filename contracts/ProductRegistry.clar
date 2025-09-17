(define-constant ERR-NOT-AUTHORIZED u100)
(define-constant ERR-INVALID-PRODUCT-ID u101)
(define-constant ERR-INVALID-ORIGIN u102)
(define-constant ERR-INVALID-METADATA u103)
(define-constant ERR-INVALID-TIMESTAMP u104)
(define-constant ERR-PRODUCT-ALREADY-EXISTS u105)
(define-constant ERR-PRODUCT-NOT-FOUND u106)
(define-constant ERR-INVALID-CATEGORY u107)
(define-constant ERR-INVALID-STATUS u108)
(define-constant ERR-INVALID-OWNER u109)
(define-constant ERR-INVALID-BATCH-SIZE u110)
(define-constant ERR-INVALID-EXPIRY u111)
(define-constant ERR-INVALID-LOCATION u112)
(define-constant ERR-INVALID-CURRENCY u113)
(define-constant ERR-INVALID-PRICE u114)
(define-constant ERR-INVALID-UPDATE-PARAM u115)
(define-constant ERR-MAX-PRODUCTS-EXCEEDED u116)
(define-constant ERR-AUTHORITY-NOT-VERIFIED u117)
(define-constant ERR-INVALID-MIN-QUANTITY u118)
(define-constant ERR-INVALID-MAX-QUANTITY u119)
(define-constant ERR-INVALID-SUPPLIER u120)
(define-constant ERR-INVALID-MANUFACTURER u121)
(define-constant ERR-INVALID-DISTRIBUTOR u122)
(define-constant ERR-INVALID-RETAILER u123)
(define-constant ERR-INVALID-CERTIFICATION u124)
(define-constant ERR-INVALID-UPDATE u125)

(define-data-var next-product-id uint u0)
(define-data-var max-products uint u1000000)
(define-data-var registration-fee uint u500)
(define-data-var authority-contract (optional principal) none)

(define-map products
  uint
  {
    origin: (string-ascii 100),
    metadata: (string-ascii 256),
    category: (string-ascii 50),
    status: bool,
    owner: principal,
    batch-size: uint,
    expiry: uint,
    location: (string-ascii 100),
    currency: (string-ascii 20),
    price: uint,
    timestamp: uint,
    creator: principal,
    min-quantity: uint,
    max-quantity: uint,
    supplier: principal,
    manufacturer: principal,
    distributor: principal,
    retailer: principal,
    certification: (string-ascii 100)
  }
)

(define-map products-by-origin
  (string-ascii 100)
  uint)

(define-map product-updates
  uint
  {
    update-origin: (string-ascii 100),
    update-metadata: (string-ascii 256),
    update-timestamp: uint,
    updater: principal
  }
)

(define-read-only (get-product (id uint))
  (map-get? products id)
)

(define-read-only (get-product-updates (id uint))
  (map-get? product-updates id)
)

(define-read-only (is-product-registered (origin (string-ascii 100)))
  (is-some (map-get? products-by-origin origin))
)

(define-private (validate-origin (origin (string-ascii 100)))
  (if (and (> (len origin) u0) (<= (len origin) u100))
      (ok true)
      (err ERR-INVALID-ORIGIN))
)

(define-private (validate-metadata (metadata (string-ascii 256)))
  (if (<= (len metadata) u256)
      (ok true)
      (err ERR-INVALID-METADATA))
)

(define-private (validate-category (category (string-ascii 50)))
  (if (and (> (len category) u0) (<= (len category) u50))
      (ok true)
      (err ERR-INVALID-CATEGORY))
)

(define-private (validate-batch-size (size uint))
  (if (> size u0)
      (ok true)
      (err ERR-INVALID-BATCH-SIZE))
)

(define-private (validate-expiry (expiry uint))
  (if (> expiry block-height)
      (ok true)
      (err ERR-INVALID-EXPIRY))
)

(define-private (validate-location (loc (string-ascii 100)))
  (if (and (> (len loc) u0) (<= (len loc) u100))
      (ok true)
      (err ERR-INVALID-LOCATION))
)

(define-private (validate-currency (cur (string-ascii 20)))
  (if (or (is-eq cur "STX") (is-eq cur "USD") (is-eq cur "BTC"))
      (ok true)
      (err ERR-INVALID-CURRENCY))
)

(define-private (validate-price (price uint))
  (if (> price u0)
      (ok true)
      (err ERR-INVALID-PRICE))
)

(define-private (validate-min-quantity (min uint))
  (if (> min u0)
      (ok true)
      (err ERR-INVALID-MIN-QUANTITY))
)

(define-private (validate-max-quantity (max uint))
  (if (> max u0)
      (ok true)
      (err ERR-INVALID-MAX-QUANTITY))
)

(define-private (validate-supplier (supplier principal))
  (ok true)
)

(define-private (validate-manufacturer (manufacturer principal))
  (ok true)
)

(define-private (validate-distributor (distributor principal))
  (ok true)
)

(define-private (validate-retailer (retailer principal))
  (ok true)
)

(define-private (validate-certification (cert (string-ascii 100)))
  (if (<= (len cert) u100)
      (ok true)
      (err ERR-INVALID-CERTIFICATION))
)

(define-private (validate-principal (p principal))
  (if (not (is-eq p 'SP000000000000000000002Q6VF78))
      (ok true)
      (err ERR-NOT-AUTHORIZED))
)

(define-public (set-authority-contract (contract-principal principal))
  (begin
    (try! (validate-principal contract-principal))
    (asserts! (is-none (var-get authority-contract)) (err ERR-AUTHORITY-NOT-VERIFIED))
    (var-set authority-contract (some contract-principal))
    (ok true)
  )
)

(define-public (set-max-products (new-max uint))
  (begin
    (asserts! (> new-max u0) (err ERR-MAX-PRODUCTS-EXCEEDED))
    (asserts! (is-some (var-get authority-contract)) (err ERR-AUTHORITY-NOT-VERIFIED))
    (var-set max-products new-max)
    (ok true)
  )
)

(define-public (set-registration-fee (new-fee uint))
  (begin
    (asserts! (>= new-fee u0) (err ERR-INVALID-UPDATE-PARAM))
    (asserts! (is-some (var-get authority-contract)) (err ERR-AUTHORITY-NOT-VERIFIED))
    (var-set registration-fee new-fee)
    (ok true)
  )
)

(define-public (register-product
  (origin (string-ascii 100))
  (metadata (string-ascii 256))
  (category (string-ascii 50))
  (batch-size uint)
  (expiry uint)
  (location (string-ascii 100))
  (currency (string-ascii 20))
  (price uint)
  (min-quantity uint)
  (max-quantity uint)
  (supplier principal)
  (manufacturer principal)
  (distributor principal)
  (retailer principal)
  (certification (string-ascii 100))
)
  (let (
        (next-id (var-get next-product-id))
        (current-max (var-get max-products))
        (authority (var-get authority-contract))
      )
    (asserts! (< next-id current-max) (err ERR-MAX-PRODUCTS-EXCEEDED))
    (try! (validate-origin origin))
    (try! (validate-metadata metadata))
    (try! (validate-category category))
    (try! (validate-batch-size batch-size))
    (try! (validate-expiry expiry))
    (try! (validate-location location))
    (try! (validate-currency currency))
    (try! (validate-price price))
    (try! (validate-min-quantity min-quantity))
    (try! (validate-max-quantity max-quantity))
    (try! (validate-supplier supplier))
    (try! (validate-manufacturer manufacturer))
    (try! (validate-distributor distributor))
    (try! (validate-retailer retailer))
    (try! (validate-certification certification))
    (asserts! (is-none (map-get? products-by-origin origin)) (err ERR-PRODUCT-ALREADY-EXISTS))
    (let ((authority-recipient (unwrap! authority (err ERR-AUTHORITY-NOT-VERIFIED))))
      (try! (stx-transfer? (var-get registration-fee) tx-sender authority-recipient))
    )
    (map-set products next-id
      {
        origin: origin,
        metadata: metadata,
        category: category,
        status: true,
        owner: tx-sender,
        batch-size: batch-size,
        expiry: expiry,
        location: location,
        currency: currency,
        price: price,
        timestamp: block-height,
        creator: tx-sender,
        min-quantity: min-quantity,
        max-quantity: max-quantity,
        supplier: supplier,
        manufacturer: manufacturer,
        distributor: distributor,
        retailer: retailer,
        certification: certification
      }
    )
    (map-set products-by-origin origin next-id)
    (var-set next-product-id (+ next-id u1))
    (print { event: "product-registered", id: next-id })
    (ok next-id)
  )
)

(define-public (update-product
  (product-id uint)
  (update-origin (string-ascii 100))
  (update-metadata (string-ascii 256))
)
  (let ((product (map-get? products product-id)))
    (match product
      p
        (begin
          (asserts! (is-eq (get creator p) tx-sender) (err ERR-NOT-AUTHORIZED))
          (try! (validate-origin update-origin))
          (try! (validate-metadata update-metadata))
          (let ((existing (map-get? products-by-origin update-origin)))
            (match existing
              existing-id
                (asserts! (is-eq existing-id product-id) (err ERR-PRODUCT-ALREADY-EXISTS))
              (begin true)
            )
          )
          (let ((old-origin (get origin p)))
            (if (is-eq old-origin update-origin)
                (ok true)
                (begin
                  (map-delete products-by-origin old-origin)
                  (map-set products-by-origin update-origin product-id)
                  (ok true)
                )
            )
          )
          (map-set products product-id
            (merge p
              {
                origin: update-origin,
                metadata: update-metadata,
                timestamp: block-height
              }
            )
          )
          (map-set product-updates product-id
            {
              update-origin: update-origin,
              update-metadata: update-metadata,
              update-timestamp: block-height,
              updater: tx-sender
            }
          )
          (print { event: "product-updated", id: product-id })
          (ok true)
        )
      (err ERR-PRODUCT-NOT-FOUND)
    )
  )
)

(define-public (get-product-count)
  (ok (var-get next-product-id))
)

(define-public (check-product-existence (origin (string-ascii 100)))
  (ok (is-product-registered origin))
)