import { expect, it } from "vitest";
import { relayable, typeFromNotes, webUrl } from "@/lib/media";
import { parseBoard } from "@/lib/parse";
import { sampleRaw } from "@/lib/sample";

it("reads the home type from notes, in the order given", () => {
  expect(typeFromNotes("1958 brick ranch estate sale")).toBe("Ranch");
  expect(typeFromNotes("low-HOA townhome", "ranch next door")).toBe("Townhome");
  expect(typeFromNotes("Bi-level; price reduced")).toBe("Bi-level");
  expect(typeFromNotes("1-car garage", "")).toBe("");
});

it("prefers the Home Type and Photo URL columns", () => {
  const offer = sampleRaw.offer.map((r, i) => (i < 8 ? r : [...Array.from({ length: 24 }, (_, c) => r[c] ?? ""), ...(i === 8 ? ["Home Type", "Photo URL"] : ["Cape Cod", "https://example.com/p.jpg"])]));
  expect(parseBoard({ ...sampleRaw, offer }).listings[0]).toMatchObject({ homeType: "Cape Cod", photo: "https://example.com/p.jpg" });
  expect(parseBoard(sampleRaw).listings[0]).toMatchObject({ homeType: "Ranch", photo: null });
});

it("accepts only web addresses as photos", () => {
  expect(webUrl("javascript:alert(1)")).toBeNull();
  expect(webUrl("")).toBeNull();
});

it("relays only from known photo hosts over https", () => {
  expect(relayable("https://ap.rdcpix.com/a.webp")).toBe(true);
  expect(relayable("https://photos.zillowstatic.com/fp/a.webp")).toBe(true);
  for (const u of ["http://ap.rdcpix.com/a", "https://ap.rdcpix.com:8080/a", "https://evilrdcpix.com/a", "https://rdcpix.com.evil.com/a", "https://ap.rdcpix.com@evil.com/a", "http://169.254.169.254/", ""])
    expect(relayable(u)).toBe(false);
});
