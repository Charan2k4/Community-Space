import type { Metadata } from "next";
import Image from "next/image";
import { PHOTOS, PHOTO_CHANGES } from "@/assets/photos";

export const metadata: Metadata = { title: "Photo credits" };

/**
 * Attribution for every photograph in the interface, as the Creative Commons
 * Attribution licence requires: title, creator, source, licence and changes.
 */
export default function CreditsPage() {
  const photos = Object.values(PHOTOS);
  return (
    <div className="container-page section-y">
      <div className="max-w-4xl space-y-7">
        <header className="space-y-2">
          <p className="eyebrow text-primary">About the photos</p>
          <h1 className="text-page">Photo credits</h1>
          <p className="max-w-2xl leading-relaxed text-muted-foreground">
            The photographs on this site illustrate the kinds of activities
            community spaces can host. The people and places shown are not users
            or listings of this platform. Each photo is used under the{" "}
            <a
              href="https://creativecommons.org/licenses/by/2.0/"
              className="text-primary underline underline-offset-2"
              rel="license noopener"
              target="_blank"
            >
              Creative Commons Attribution 2.0
            </a>{" "}
            licence. {PHOTO_CHANGES}
          </p>
        </header>

        <ul className="divide-y border-y">
          {photos.map((photo) => (
            <li
              key={photo.credit.sourceUrl}
              className="grid grid-cols-[5rem_minmax(0,1fr)] gap-4 py-4 sm:grid-cols-[7rem_minmax(0,1fr)] sm:gap-6"
            >
              <div className="relative aspect-[4/3] overflow-hidden rounded-md bg-muted">
                <Image
                  src={photo.src}
                  alt=""
                  fill
                  placeholder="blur"
                  sizes="112px"
                  className="object-cover"
                />
              </div>
              <div className="min-w-0 space-y-1 text-sm wrap-anywhere">
                <p className="font-medium text-foreground">
                  <a
                    href={photo.credit.sourceUrl}
                    className="underline-offset-2 hover:underline"
                    target="_blank"
                    rel="noopener"
                  >
                    {photo.credit.title}
                  </a>
                </p>
                <p className="text-muted-foreground">
                  by{" "}
                  <a
                    href={photo.credit.creatorUrl}
                    className="underline underline-offset-2 hover:text-foreground"
                    target="_blank"
                    rel="noopener"
                  >
                    {photo.credit.creator}
                  </a>
                  , licensed under{" "}
                  <a
                    href={photo.credit.licenseUrl}
                    className="underline underline-offset-2 hover:text-foreground"
                    target="_blank"
                    rel="license noopener"
                  >
                    {photo.credit.license}
                  </a>
                </p>
                <p className="text-muted-foreground">
                  Shows:{" "}
                  {photo.alt.charAt(0).toLowerCase() + photo.alt.slice(1)}.
                </p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
