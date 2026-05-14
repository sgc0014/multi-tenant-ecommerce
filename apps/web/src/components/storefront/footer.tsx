import Link from "next/link";

interface Store {
  name: string;
  email?: string | null;
  phone?: string | null;
}

export default function StorefrontFooter({ store }: { store: Store | null }) {
  return (
    <footer className="border-t bg-muted/30 mt-16">
      <div className="container py-12 grid grid-cols-1 md:grid-cols-3 gap-8">
        <div>
          <h3 className="font-semibold mb-3">{store?.name ?? "Store"}</h3>
          {store?.email && (
            <p className="text-sm text-muted-foreground">
              Email:{" "}
              <a href={`mailto:${store.email}`} className="hover:underline">
                {store.email}
              </a>
            </p>
          )}
          {store?.phone && (
            <p className="text-sm text-muted-foreground mt-1">Phone: {store.phone}</p>
          )}
        </div>

        <div>
          <h3 className="font-semibold mb-3">Shop</h3>
          <ul className="space-y-2 text-sm text-muted-foreground">
            <li><Link href="/products" className="hover:text-foreground">All Products</Link></li>
            <li><Link href="/search" className="hover:text-foreground">Search</Link></li>
            <li><Link href="/account" className="hover:text-foreground">My Account</Link></li>
            <li><Link href="/account/orders" className="hover:text-foreground">Order History</Link></li>
          </ul>
        </div>

        <div>
          <h3 className="font-semibold mb-3">Info</h3>
          <ul className="space-y-2 text-sm text-muted-foreground">
            <li><Link href="/pages/shipping" className="hover:text-foreground">Shipping Policy</Link></li>
            <li><Link href="/pages/returns" className="hover:text-foreground">Returns</Link></li>
            <li><Link href="/pages/privacy" className="hover:text-foreground">Privacy Policy</Link></li>
            <li><Link href="/pages/terms" className="hover:text-foreground">Terms of Service</Link></li>
          </ul>
        </div>
      </div>

      <div className="container py-4 border-t text-center text-xs text-muted-foreground">
        © {new Date().getFullYear()} {store?.name ?? "Store"}. All rights reserved.
      </div>
    </footer>
  );
}
