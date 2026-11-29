import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PRODUCTS, displayName, findProduct, formatSum, minPrice } from "@/lib/menu";
import ProductDetail from "@/components/ProductDetail";
import Footer from "@/components/Footer";

export const dynamicParams = false;

export function generateStaticParams() {
  return PRODUCTS.map((p) => ({ id: p.id }));
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const p = findProduct((await params).id);
  if (!p) return {};
  const title = `${displayName(p)} — ${formatSum(minPrice(p))} | 505 Burger`;
  return { title, description: p.description, openGraph: { title, description: p.description, images: [p.image] } };
}

export default async function ProductPage({ params }: { params: Promise<{ id: string }> }) {
  const p = findProduct((await params).id);
  if (!p) notFound();
  return (
    <>
      <ProductDetail id={p.id} />
      <Footer />
    </>
  );
}
