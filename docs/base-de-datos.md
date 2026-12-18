# Diagrama de la base de datos

Las 16 tablas propias de la app, sacadas de la base el 4 de diciembre de 2026 y, las dos del amigo
secreto, de su migración el 9 de diciembre; `gifts.in_all_wishlists`, el 18 de diciembre. Al agregar una
migración que las cambie, hay que actualizar este archivo.

No aparecen las tablas internas de Laravel (`jobs`, `cache`, `sessions`, `notifications`,
`personal_access_tokens`…) ni las columnas `created_at`, `updated_at` y `remember_token`.

Cómo leerlo: `||` es exactamente uno, `|o` es uno o ninguno y `o{` es cero o muchos. PK es la clave
primaria, FK apunta a otra tabla y UK no se puede repetir.

```mermaid
erDiagram
    users ||--o{ wishlists : "crea"
    users ||--o{ gifts : "quiere"
    products ||--o{ gifts : "es el producto de"
    gifts ||--o{ gift_wishlist : "está en"
    wishlists ||--o{ gift_wishlist : "contiene"
    gifts ||--o{ reservations : "se reserva en"
    users ||--o{ reservations : "reserva"
    wishlists |o--o{ reservations : "desde donde se reservó"
    wishlists ||--o{ wishlist_accesses : "se comparte por"
    users ||--o{ wishlist_accesses : "pide o recibe"
    users ||--o{ follows : "sigue"
    users ||--o{ follows : "es seguido"
    groups ||--o{ group_members : "reúne"
    users ||--o{ group_members : "integra"
    users |o--o{ group_members : "invita"
    groups ||--o{ secret_santas : "organiza"
    users |o--o{ secret_santas : "lo crea"
    secret_santas ||--o{ secret_santa_participants : "sortea entre"
    users ||--o{ secret_santa_participants : "participa"
    wishlists |o--o{ secret_santa_participants : "se elige para"
    secret_santa_participants |o--o| secret_santa_participants : "le regala a"
    categories ||--o{ products : "agrupa"
    users |o--o{ products : "escribe la ficha"
    products ||--o{ product_likes : "recibe"
    users ||--o{ product_likes : "da me gusta"
    products ||--o{ product_tag : "lleva"
    tags ||--o{ product_tag : "etiqueta"
    users {
        bigint id PK
        varchar name
        varchar username UK
        boolean show_name
        varchar avatar_path
        boolean is_private
        varchar email UK
        timestamp email_verified_at
        varchar password
    }
    follows {
        bigint id PK
        bigint follower_id FK
        bigint followed_id FK
        varchar status
        timestamp responded_at
    }
    groups {
        bigint id PK
        varchar name
        varchar invite_token UK
    }
    group_members {
        bigint id PK
        bigint group_id FK
        bigint user_id FK
        bigint invited_by_id FK
        varchar status
        boolean is_admin
        timestamp responded_at
    }
    secret_santas {
        bigint id PK
        bigint group_id FK
        bigint created_by_id FK
        varchar name
        int budget
        date exchange_date
        timestamp drawn_at
        timestamp reminded_at
    }
    secret_santa_participants {
        bigint id PK
        bigint secret_santa_id FK
        bigint user_id FK
        varchar status
        bigint wishlist_id FK
        bigint gives_to_id FK, UK
        timestamp responded_at
    }
    wishlists {
        bigint id PK
        bigint user_id FK
        varchar name
        varchar description
        varchar visibility
        varchar share_token UK
        date event_date
        timestamp deleted_at
    }
    wishlist_accesses {
        bigint id PK
        bigint wishlist_id FK
        bigint user_id FK
        varchar status
        varchar source
        varchar message
        timestamp responded_at
    }
    gifts {
        bigint id PK
        bigint user_id FK
        bigint product_id FK
        varchar alias
        varchar notes
        varchar priority
        boolean in_all_wishlists
        timestamp received_at
        timestamp deleted_at
    }
    gift_wishlist {
        bigint wishlist_id PK, FK
        bigint gift_id PK, FK
        int position
    }
    reservations {
        bigint id PK
        bigint gift_id FK
        bigint wishlist_id FK
        bigint user_id FK
        varchar status
        timestamp expires_at
        timestamp expiry_warned_at
        timestamp released_at
        varchar note
        tinyint active_flag
    }
    products {
        bigint id PK
        bigint category_id FK
        bigint created_by_user_id FK
        varchar name
        text description
        varchar url
        varchar image_url
        varchar image_path
        decimal reference_price
        varchar currency
        boolean is_public
        timestamp deleted_at
    }
    product_likes {
        bigint id PK
        bigint product_id FK
        bigint user_id FK
    }
    categories {
        bigint id PK
        varchar name UK
        varchar slug UK
        varchar description
        varchar icon
        boolean active
    }
    tags {
        bigint id PK
        varchar name UK
        varchar slug UK
        int products_count
    }
    product_tag {
        bigint product_id PK, FK
        bigint tag_id PK, FK
    }
```

## Lo que el diagrama no muestra

Combinaciones que la base no deja repetir:

| Tabla | Columnas | Qué garantiza |
|-------|----------|---------------|
| `reservations` | `gift_id`, `active_flag` | una sola reserva activa por regalo; las terminadas quedan como historial |
| `follows` | `follower_id`, `followed_id` | se sigue a alguien una sola vez |
| `group_members` | `group_id`, `user_id` | se está en un grupo una sola vez |
| `secret_santa_participants` | `secret_santa_id`, `user_id` | se participa una sola vez en cada amigo secreto |
| `secret_santa_participants` | `gives_to_id` | a cada participante le regala una sola persona |
| `wishlist_accesses` | `wishlist_id`, `user_id` | un solo acceso por persona y lista |
| `product_likes` | `product_id`, `user_id` | un «me gusta» por persona y producto |

`gifts.in_all_wishlists` no reemplaza a `gift_wishlist`: un regalo con la marca tiene su fila en
cada lista de su dueño, y una lista nueva se las agrega al crearse.

`gifts`, `wishlists` y `products` tienen `deleted_at`: al eliminarlos desde la app, la fila queda
marcada y no se borra.
