/**
 * Formas de las respuestas de la API. El contrato completo está en docs/openapi.yaml.
 */

/** Una persona. El correo y las preferencias solo vienen en el perfil propio. */
export interface User {
  username: string;
  handle: string;
  display_name: string;
  avatar: string | null;
  initials: string;
  /** Solo en el perfil propio: el nombre real, el correo y los ajustes de privacidad. */
  name?: string;
  email?: string;
  show_name?: boolean;
  is_private?: boolean;
  /** Solo en el perfil propio: el cumpleaños como «mm-dd», sin año, o null si no lo dio. */
  birthday?: string | null;
}

/** Lo que el menú cuenta: avisos sin leer y solicitudes o invitaciones por responder. */
export interface Counts {
  unread_notifications: number;
  pending_requests: number;
}

export interface ProfileChanges {
  name?: string;
  username?: string;
  show_name?: boolean;
  is_private?: boolean;
  /** «mm-dd», sin año; null lo borra. */
  birthday?: string | null;
}

export interface AppNotification {
  id: string;
  title: string | null;
  detail: string | null;
  /** Ruta de la app que abre el aviso (`/regalar/5`). La arma `AppPath` en la API. */
  url: string | null;
  /** De qué se trata («birthday-coming», «follow-received»...): elige su ícono. */
  kind?: string;
  read: boolean;
  created_at: string | null;
}

export interface Follow {
  id: number;
  status: FollowStatus;
  follower?: User;
  followed?: User;
}

export interface FollowLists {
  pending_for_me: Follow[];
  followers: Follow[];
  following: Follow[];
  my_pending: Follow[];
}

export type GroupMemberStatus = 'pendiente' | 'aceptado';

export interface GroupMember {
  /** `pendiente`: lo invitaron y no ha respondido. Solo le llega a quien administra. */
  status: GroupMemberStatus;
  is_admin: boolean;
  user: User;
}

/** Un grupo mío. Sus integrantes ven las listas públicas de los demás sin seguirse. */
export interface Group {
  id: number;
  name: string;
  /** Si lo administro yo. */
  is_admin: boolean;
  /** Sin contar a los invitados que no han respondido. */
  members_count: number;
  /** Solo en el detalle. */
  members?: GroupMember[];
  /** El del enlace para unirse. Solo para quien administra. */
  invite_token?: string;
}

/** Un grupo al que todavía no entro. */
export type GroupSummary = Pick<Group, 'id' | 'name' | 'members_count'>;

export interface GroupInvitation {
  group: GroupSummary;
  invited_by: User | null;
}

export interface GroupLists {
  groups: Group[];
  invitations: GroupInvitation[];
}

export interface GroupLinkPreview extends GroupSummary {
  is_member: boolean;
}

export type SecretSantaStatus = 'abierto' | 'sorteado';
export type ParticipantStatus = 'pendiente' | 'aceptado';

/** De una lista, en el amigo secreto, solo se dice cuál es. */
export type ListName = Pick<Wishlist, 'id' | 'name'>;

/** Lo mío en un amigo secreto. */
export interface SecretSantaMe {
  status: ParticipantStatus;
  /** La que elegí para quien me regale. Sin lista, ve mis listas públicas. */
  wishlist: ListName | null;
  /** A quién le regalo, con la lista que eligió para mí. Solo después del sorteo. */
  gives_to: { user: User; wishlist: ListName | null } | null;
}

/**
 * Un amigo secreto de un grupo. A quién le toca a quién solo sale en `me.gives_to`, y solo lo mío:
 * `participants` nunca lo dice, tampoco a quien lo organizó.
 */
export interface SecretSanta {
  id: number;
  name: string;
  /** En pesos chilenos. */
  budget: number | null;
  exchange_date: string | null;
  status: SecretSantaStatus;
  group: Pick<Group, 'id' | 'name'>;
  organizer: User | null;
  /** Si administro su grupo: lo configuro, lo sorteo y lo elimino. */
  is_admin: boolean;
  /** Cuántos participan. */
  participants_count: number;
  /** Cuántos no han dicho si participan. Después del sorteo, siempre 0. */
  pending_count: number;
  /** En el detalle y en la lista de un grupo. */
  participants?: { status: ParticipantStatus; user: User }[];
  /** Sin valor si no participo ni me preguntaron. */
  me: SecretSantaMe | null;
}

export interface SecretSantaInput {
  name: string;
  budget: number | null;
  exchange_date: string | null;
}

export type AccessStatus = 'pendiente' | 'aprobado' | 'rechazado' | 'revocado';
export type AccessSource = 'invitacion' | 'solicitud' | 'enlace';

/** Un permiso sobre una lista privada. En lo que pedí yo, sin nombre de lista si no me la dieron. */
export interface WishlistAccess {
  id: number;
  status: AccessStatus;
  source: AccessSource;
  message: string | null;
  responded_at: string | null;
  user?: User;
  wishlist?: Pick<Wishlist, 'id' | 'owner'> & Partial<Wishlist>;
}

/** El cuerpo del 403 de una lista privada que no puedo ver. Nunca trae su nombre. */
export interface LockedWishlist {
  owner: User;
  access_status: AccessStatus | null;
  can_request: boolean;
}

export interface LoginResponse {
  token: string;
  user: User;
}

/** Lo que pide `POST /users` para crear una cuenta (sin el nombre del dispositivo). */
export interface NewAccount {
  name: string;
  username: string;
  email: string;
  password: string;
  password_confirmation: string;
}

export type WishlistVisibility = 'publica' | 'privada';

export interface Wishlist {
  id: number;
  name: string;
  description: string | null;
  visibility: WishlistVisibility;
  /** aaaa-mm-dd */
  event_date: string | null;
  /** En los listados y en el detalle. Los regalos mismos se piden por página (WishlistsService.gifts). */
  gifts_count?: number;
  /**
   * Solo en los listados: hasta cuatro fotos de sus regalos para su portada, primero las de regalos
   * que están solo en esta lista y después las de los últimos que entraron.
   */
  cover?: string[];
  owner?: User;
  is_mine: boolean;
  /** Solo para el dueño de una lista privada. */
  share_token?: string | null;
  /**
   * Solo para quien no es el dueño, en el detalle: cuántos regalos quedan libres y cuántos le
   * llevo yo. Al dueño no le llegan: le dirían cuántos ya tienen quien se los regale.
   */
  gifts_free_count?: number;
  gifts_mine_count?: number;
}

export interface Category {
  id: number;
  name: string;
  slug: string;
}

export type TopSize = 'XS' | 'S' | 'M' | 'L' | 'XL' | 'XXL';
export type GiftPreference = 'cosas' | 'experiencias' | 'ambas';

/** Los gustos de alguien, para acertar con su regalo. Todo opcional. */
export interface Tastes {
  sizes: { top: TopSize | null; bottom: string | null; shoes: string | null; ring: string | null };
  /** Slugs de la lista fija (`TASTE_COLORS`). */
  colors: string[];
  prefers: GiftPreference | null;
  /** Lo que le encanta. */
  loves: string | null;
  /** Lo que mejor no le regalen. */
  avoid: string | null;
  /** Alergias o dieta. */
  diet: string | null;
  stores: string | null;
  categories: Category[];
}

/** Lo que se manda al guardar los gustos: enteros, con las categorías por id. */
export type TastesChanges = Omit<Tastes, 'categories'> & { category_ids: number[] };

/** Un cumpleaños próximo de alguien que sigo o de mis grupos. */
export interface UpcomingBirthday {
  user: User;
  /** «mm-dd» */
  birthday: string;
  /** La fecha del próximo («aaaa-mm-dd»). */
  date: string;
}

export interface Product {
  id: number;
  name: string;
  description: string | null;
  url: string | null;
  image: string | null;
  /** Decimal como texto: «12990.00». */
  reference_price: string | null;
  currency: string | null;
  is_public: boolean;
  /** Lo escribió quien pregunta: solo su autor puede retirarlo del catálogo. */
  is_mine: boolean;
  category?: Category | null;
  likes?: number;
  liked_by_me?: boolean;
}

export type GiftPriority = 'baja' | 'media' | 'alta';

/**
 * Un regalo. Es de la persona y puede estar en varias de sus listas, o en ninguna.
 *
 * `is_reserved` y `reserved_by_me` solo llegan a quien mira una lista ajena: en los míos no vienen,
 * y su ausencia significa «es tuyo», no «está libre». `wishlists`, al revés, solo en los míos.
 */
export interface Gift {
  id: number;
  /** El nombre que le dio el dueño, o el del producto si no le dio uno. */
  name: string;
  notes: string | null;
  priority: GiftPriority;
  received: boolean;
  product?: Product;
  is_reserved?: boolean;
  reserved_by_me?: boolean;
  /** El id de mi reserva, para soltarla. Nunca el de la reserva de otra persona. */
  my_reservation_id?: number | null;
  /** En qué listas está. Solo en mis regalos. */
  wishlists?: Pick<Wishlist, 'id' | 'name'>[];
  /** Si está en todas mis listas, también en las que cree después. Solo en mis regalos. */
  in_all_wishlists?: boolean;
}

export type FollowStatus = 'pendiente' | 'aceptado';

/** El perfil de alguien, con exactamente las listas que puedo abrir. */
export interface UserProfile extends User {
  is_private: boolean;
  /** Cómo lo sigo yo: null si no lo sigo ni se lo pedí. */
  follow_status: FollowStatus | null;
  /** Si veo su perfil entero o está cerrado para mí. */
  profile_open: boolean;
  /** Su cumpleaños («mm-dd», sin año): null si no lo dio o si su perfil está cerrado para mí. */
  birthday: string | null;
  /** Sus gustos: null si no llenó nada o si su perfil está cerrado para mí. */
  tastes: Tastes | null;
  wishlists: Wishlist[];
}

/** Una reserva mía («Lo que vas a regalar»). */
export interface Reservation {
  id: number;
  note: string | null;
  /** Fecha y hora ISO en que se suelta sola. */
  expires_at: string | null;
  gift: Gift;
  /** Para quién es. */
  owner: User;
  /**
   * Una lista donde está el regalo y que todavía puedo ver. null si ya no alcanzo ninguna: la
   * reserva se suelta sola dentro de la hora siguiente.
   */
  wishlist: Wishlist | null;
}

/** Lo que no se manda queda como está; `wishlist_ids` deja el regalo en esas listas y en ninguna otra. */
export interface GiftChanges {
  alias?: string | null;
  notes?: string | null;
  priority?: GiftPriority;
  /** En todas mis listas. En true, `wishlist_ids` no cuenta; en false, le quita la marca. */
  in_all_wishlists?: boolean;
  wishlist_ids?: number[];
}

/** Un regalo nuevo: del catálogo (con `product_id`) o escrito a mano (con nombre y categoría). */
export interface NewGift {
  product_id?: number;
  name?: string;
  category_id?: number;
  description?: string | null;
  url?: string | null;
  reference_price?: number | null;
  image?: File | null;
  /** La foto de la tienda, enlazada: la que trae LinkPreviewService. Si también va `image`, manda esa. */
  image_url?: string | null;
  share_with_catalog?: boolean;
  alias?: string | null;
  notes?: string | null;
  priority: GiftPriority;
  /** En todas mis listas, también en las que cree después. En true, `wishlist_ids` no cuenta. */
  in_all_wishlists?: boolean;
  /** En qué listas va. Sin ninguna, lo veo solo yo. */
  wishlist_ids?: number[];
}

/** Lo que se supo de un producto con solo su link. Todo puede faltar menos el link. */
export interface LinkPreview {
  /** El link sin el rastreo de los anuncios: el que conviene guardar. */
  url: string;
  name: string | null;
  image_url: string | null;
  price: number | null;
  currency: string | null;
  /** Si se pudo leer la página. En false, lo que hay salió solo del link. */
  page_read: boolean;
}

export interface WishlistInput {
  name: string;
  description: string | null;
  visibility: WishlistVisibility;
  event_date: string | null;
}

/** Una página de resultados, como la arma Laravel. */
export interface Page<T> {
  data: T[];
  meta: { current_page: number; last_page: number; per_page: number; total: number };
}
