import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { Builder } from "@/components/builder/builder";
import { CutDrawing } from "@/components/drawings/cut-drawing";
import { RingDrawing } from "@/components/drawings/ring-drawing";
import { routing } from "@/i18n/routing";

export default async function HomePage({ params }: PageProps<"/[locale]">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  return (
    <Builder
      drawings={{
        rings: {
          solitaire: <RingDrawing style="solitaire" />,
          pave: <RingDrawing style="pave" />,
          "three-stone": <RingDrawing style="three-stone" />,
        },
        styles: {
          solitaire: <RingDrawing style="solitaire" topOnly className="w-full max-w-28" />,
          pave: <RingDrawing style="pave" topOnly className="w-full max-w-28" />,
          "three-stone": <RingDrawing style="three-stone" topOnly className="w-full max-w-28" />,
        },
        shapes: {
          round: <CutDrawing shape="round" />,
          oval: <CutDrawing shape="oval" />,
          emerald: <CutDrawing shape="emerald" />,
          pear: <CutDrawing shape="pear" />,
          cushion: <CutDrawing shape="cushion" />,
        },
      }}
    />
  );
}
