 
;; City Token Contract
;; Clarity v3 compatible
;; Implements SIP-10 fungible token standard with staking for governance and rewards
;; Manages city-specific tokens for urban participation

;; Error codes
(define-constant ERR-NOT-AUTHORIZED u100)
(define-constant ERR-INSUFFICIENT-BALANCE u101)
(define-constant ERR-INSUFFICIENT-STAKE u102)
(define-constant ERR-INSUFFICIENT-ALLOWANCE u103)
(define-constant ERR-MAX-SUPPLY-REACHED u104)
(define-constant ERR-PAUSED u105)
(define-constant ERR-ZERO-ADDRESS u106)
(define-constant ERR-INVALID-AMOUNT u107)
(define-constant ERR-SELF-APPROVAL u108)

;; Token metadata (SIP-10 compliant)
(define-fungible-token city-token u100000000000000) ;; Max supply 100B micro-units (assuming 6 decimals: 100M tokens)
(define-constant TOKEN-NAME "CitySync Token")
(define-constant TOKEN-SYMBOL "CITY")
(define-constant TOKEN-DECIMALS u6)
(define-constant MAX-SUPPLY u100000000000000) ;; 100M tokens * 10^6

;; Admin and contract state
(define-data-var admin principal tx-sender)
(define-data-var paused bool false)
(define-data-var total-supply uint u0)

;; Allowances for SIP-10 transfers
(define-map allowances { owner: principal, spender: principal } uint)

;; Staked balances for governance
(define-map staked-balances principal uint)

;; Private helper: is-admin
(define-private (is-admin)
  (is-eq tx-sender (var-get admin)))

;; Private helper: ensure not paused
(define-private (ensure-not-paused)
  (asserts! (not (var-get paused)) (err ERR-PAUSED)))

;; Private helper: check zero address
(define-private (check-zero-address (addr principal))
  (asserts! (not (is-eq addr 'SP000000000000000000002Q6VF78)) (err ERR-ZERO-ADDRESS)))

;; Private helper: check positive amount
(define-private (check-positive-amount (amount uint))
  (asserts! (> amount u0) (err ERR-INVALID-AMOUNT)))

;; Transfer admin rights
(define-public (transfer-admin (new-admin principal))
  (begin
    (asserts! (is-admin) (err ERR-NOT-AUTHORIZED))
    (check-zero-address new-admin)
    (var-set admin new-admin)
    (print { event: "admin-transferred", new-admin: new-admin })
    (ok true)))

;; Pause/unpause the contract
(define-public (set-paused (pause bool))
  (begin
    (asserts! (is-admin) (err ERR-NOT-AUTHORIZED))
    (var-set paused pause)
    (print { event: "pause-status-changed", paused: pause })
    (ok pause)))

;; Mint new tokens (admin only, with verification placeholder)
(define-public (mint-tokens (recipient principal) (amount uint))
  (begin
    (asserts! (is-admin) (err ERR-NOT-AUTHORIZED))
    (check-zero-address recipient)
    (check-positive-amount amount)
    (let ((new-supply (+ (var-get total-supply) amount)))
      (asserts! (<= new-supply MAX-SUPPLY) (err ERR-MAX-SUPPLY-REACHED))
      (try! (ft-mint? city-token amount recipient))
      (var-set total-supply new-supply)
      (print { event: "tokens-minted", recipient: recipient, amount: amount })
      (ok true))))

;; Burn tokens (from caller's balance)
(define-public (burn-tokens (amount uint))
  (begin
    (ensure-not-paused)
    (check-positive-amount amount)
    (try! (ft-burn? city-token amount tx-sender))
    (var-set total-supply (- (var-get total-supply) amount))
    (print { event: "tokens-burned", burner: tx-sender, amount: amount })
    (ok true)))

;; Transfer tokens (SIP-10)
(define-public (transfer (recipient principal) (amount uint))
  (begin
    (ensure-not-paused)
    (check-zero-address recipient)
    (check-positive-amount amount)
    (try! (ft-transfer? city-token amount tx-sender recipient))
    (print { event: "transfer", sender: tx-sender, recipient: recipient, amount: amount })
    (ok true)))

;; Approve spender allowance (SIP-10)
(define-public (approve (spender principal) (amount uint))
  (begin
    (ensure-not-paused)
    (check-zero-address spender)
    (asserts! (not (is-eq tx-sender spender)) (err ERR-SELF-APPROVAL))
    (ok (map-set allowances { owner: tx-sender, spender: spender } amount))))

;; Transfer from (using allowance, SIP-10)
(define-public (transfer-from (owner principal) (recipient principal) (amount uint))
  (begin
    (ensure-not-paused)
    (check-zero-address owner)
    (check-zero-address recipient)
    (check-positive-amount amount)
    (let ((allowance (default-to u0 (map-get? allowances { owner: owner, spender: tx-sender }))))
      (asserts! (>= allowance amount) (err ERR-INSUFFICIENT-ALLOWANCE))
      (map-set allowances { owner: owner, spender: tx-sender } (- allowance amount))
      (try! (as-contract (ft-transfer? city-token amount owner recipient)))
      (print { event: "transfer-from", owner: owner, spender: tx-sender, recipient: recipient, amount: amount })
      (ok true))))

;; Stake tokens for governance
(define-public (stake-tokens (amount uint))
  (begin
    (ensure-not-paused)
    (check-positive-amount amount)
    (try! (ft-transfer? city-token amount tx-sender (as-contract tx-sender)))
    (map-set staked-balances tx-sender (+ amount (default-to u0 (map-get? staked-balances tx-sender))))
    (print { event: "tokens-staked", staker: tx-sender, amount: amount })
    (ok true)))

;; Unstake tokens
(define-public (unstake-tokens (amount uint))
  (begin
    (ensure-not-paused)
    (check-positive-amount amount)
    (let ((staked (default-to u0 (map-get? staked-balances tx-sender))))
      (asserts! (>= staked amount) (err ERR-INSUFFICIENT-STAKE))
      (map-set staked-balances tx-sender (- staked amount))
      (try! (as-contract (ft-transfer? city-token amount tx-sender tx-sender)))
      (print { event: "tokens-unstaked", unstaker: tx-sender, amount: amount })
      (ok true))))

;; Read-only: get balance (SIP-10)
(define-read-only (get-balance (account principal))
  (ok (ft-get-balance city-token account)))

;; Read-only: get allowance
(define-read-only (get-allowance (owner principal) (spender principal))
  (ok (default-to u0 (map-get? allowances { owner: owner, spender: spender }))))

;; Read-only: get staked balance
(define-read-only (get-staked-balance (account principal))
  (ok (default-to u0 (map-get? staked-balances account))))

;; Read-only: get total supply (SIP-10)
(define-read-only (get-total-supply)
  (ok (ft-get-supply city-token)))

;; Read-only: get token name (SIP-10)
(define-read-only (get-name)
  (ok TOKEN-NAME))

;; Read-only: get token symbol (SIP-10)
(define-read-only (get-symbol)
  (ok TOKEN-SYMBOL))

;; Read-only: get token decimals (SIP-10)
(define-read-only (get-decimals)
  (ok TOKEN-DECIMALS))

;; Read-only: get admin
(define-read-only (get-admin)
  (ok (var-get admin)))

;; Read-only: check if paused
(define-read-only (is-paused)
  (ok (var-get paused)))