"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";

const classes = [
  ["death-knight", "Death Knight", "spell_deathknight_classicon.jpg"],
  ["demon-hunter", "Demon Hunter", "classicon_demonhunter.jpg"],
  ["druid", "Druid", "classicon_druid.jpg"],
  ["evoker", "Evoker", "classicon_evoker.jpg"],
  ["hunter", "Hunter", "classicon_hunter.jpg"],
  ["mage", "Mage", "classicon_mage.jpg"],
  ["monk", "Monk", "classicon_monk.jpg"],
  ["paladin", "Paladin", "classicon_paladin.jpg"],
  ["priest", "Priest", "classicon_priest.jpg"],
  ["rogue", "Rogue", "classicon_rogue.jpg"],
  ["shaman", "Shaman", "classicon_shaman.jpg"],
  ["warlock", "Warlock", "classicon_warlock.jpg"],
  ["warrior", "Warrior", "classicon_warrior.jpg"],
] as const;

type ClassSlug = (typeof classes)[number][0];
type WowheadLinks = Record<string, string>;
const automaticLinkMarker = "__auto__";
const iconUrl = (file: string) =>
  `https://wow.zamimg.com/images/wow/icons/large/${file}`;

function addWowheadLinks(
  container: Element,
  className: string,
  links: WowheadLinks,
) {
  for (const image of Array.from(container.querySelectorAll<HTMLImageElement>("img.wow-icon"))) {
    if (image.width !== 22 || image.closest("a")) continue;
    const match = image.alt.match(/^(.*?) icon$/);
    if (!match) continue;
    const abilityName = match[1];
    const iconFile = image.src.split("/").pop()?.replace(/\.[^.]+$/, "").toLowerCase();
    if (!iconFile) continue;

    const followingText = image.nextSibling;
    if (!followingText || followingText.nodeType !== Node.TEXT_NODE) continue;
    const value = followingText.textContent ?? "";
    const leadingSpace = value.match(/^\s*/)?.[0] ?? "";
    if (!value.slice(leadingSpace.length).startsWith(abilityName)) continue;

    const key = `${className}\t${abilityName}\t${iconFile}`;
    const href =
      links[key] ??
      `https://www.wowhead.com/search?q=${encodeURIComponent(`${abilityName} ${className}`)}`;
    const anchor = document.createElement("a");
    anchor.className = "wowhead-link";
    anchor.href = href;
    anchor.target = "_blank";
    anchor.rel = "noopener noreferrer";
    anchor.title = `View ${abilityName} on Wowhead`;
    const spellId = href.match(/\/spell=(\d+)/)?.[1];
    if (spellId) anchor.dataset.wowhead = `spell=${spellId}`;
    image.replaceWith(anchor);
    anchor.append(image, document.createTextNode(`${leadingSpace}${abilityName}`));
    followingText.textContent = value.slice(leadingSpace.length + abilityName.length);
  }
}

function addAutomaticWowheadLinks(
  container: Element,
  className: string,
  links: WowheadLinks,
) {
  const abilities = Object.entries(links)
    .map(([key, href]) => {
      const [mappedClass, name, marker] = key.split("\t");
      return marker === automaticLinkMarker && mappedClass === className
        ? { name, href }
        : null;
    })
    .filter((ability): ability is { name: string; href: string } => Boolean(ability))
    .sort((left, right) => right.name.length - left.name.length);
  if (!abilities.length) return;

  const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
  const textNodes: Text[] = [];
  while (walker.nextNode()) {
    const node = walker.currentNode as Text;
    const parent = node.parentElement;
    if (!parent || parent.closest("a, script, style") || parent.closest("h2, h3")) continue;
    textNodes.push(node);
  }

  for (const textNode of textNodes) {
    const text = textNode.textContent ?? "";
    const matches: Array<{
      start: number;
      end: number;
      name: string;
      href: string;
    }> = [];
    for (const ability of abilities) {
      let start = text.indexOf(ability.name);
      while (start !== -1) {
        const before = text[start - 1] ?? "";
        const after = text[start + ability.name.length] ?? "";
        if (!/[\p{L}\p{N}]/u.test(before) && !/[\p{L}\p{N}]/u.test(after)) {
          matches.push({
            start,
            end: start + ability.name.length,
            ...ability,
          });
        }
        start = text.indexOf(ability.name, start + ability.name.length);
      }
    }
    if (!matches.length) continue;

    matches.sort(
      (left, right) =>
        left.start - right.start || right.end - right.start - (left.end - left.start),
    );
    const selected = matches.filter(
      (match, index, all) =>
        !all.slice(0, index).some(
          (earlier) => match.start < earlier.end && match.end > earlier.start,
        ),
    );
    const fragment = document.createDocumentFragment();
    let cursor = 0;
    for (const match of selected) {
      fragment.append(text.slice(cursor, match.start));
      const anchor = document.createElement("a");
      anchor.className = "wowhead-link";
      anchor.href = match.href;
      anchor.target = "_blank";
      anchor.rel = "noopener noreferrer";
      anchor.title = `View ${match.name} on Wowhead`;
      const spellId = match.href.match(/\/spell=(\d+)/)?.[1];
      if (spellId) {
        anchor.dataset.wowhead = `spell=${spellId}${
          match.href.includes("/ptr/") ? "&domain=ptr" : ""
        }`;
        anchor.dataset.whIconSize = "small";
      }
      anchor.textContent = match.name;
      fragment.append(anchor);
      cursor = match.end;
    }
    fragment.append(text.slice(cursor));
    textNode.replaceWith(fragment);
  }
}

function organizeSpecCards(main: Element) {
  for (const item of Array.from(main.querySelectorAll("li"))) {
    if (!item.textContent?.includes("New Talent")) continue;
    const firstText = item.firstChild;
    if (
      firstText?.nodeType === Node.TEXT_NODE &&
      /^[🟢🔴]\uFE0F?/u.test(firstText.textContent ?? "")
    ) {
      firstText.textContent =
        firstText.textContent?.replace(/^[🟢🔴]\uFE0F?/u, "🟡") ?? "";
    }
  }

  for (const heading of Array.from(main.querySelectorAll("h3"))) {
    let cursor = heading.nextElementSibling;
    let card: HTMLUListElement | null = null;
    let followsSubheading = false;
    while (cursor && cursor.tagName !== "H2" && cursor.tagName !== "H3") {
      const next = cursor.nextElementSibling;
      if (cursor.tagName === "UL") {
        if (!card) {
          card = cursor as HTMLUListElement;
        } else {
          const firstItem = cursor.querySelector(":scope > li");
          if (firstItem && !followsSubheading) firstItem.classList.add("change-divider");
          while (cursor.firstChild) card.appendChild(cursor.firstChild);
          cursor.remove();
        }
        followsSubheading = false;
      } else if (cursor.classList.contains("hero-heading")) {
        if (!card) {
          card = document.createElement("ul");
          heading.after(card);
        }
        const subheading = document.createElement("li");
        subheading.className = "hero-subheading";
        if (card.children.length) subheading.classList.add("change-divider");
        while (cursor.firstChild) subheading.appendChild(cursor.firstChild);
        card.appendChild(subheading);
        cursor.remove();
        followsSubheading = true;
      }
      cursor = next;
    }
  }

  for (const list of Array.from(main.querySelectorAll("ul"))) {
    let next = list.nextElementSibling;
    while (next?.tagName === "UL") {
      const firstAddedItem = next.querySelector(":scope > li");
      firstAddedItem?.classList.add("change-divider");
      while (next.firstChild) list.appendChild(next.firstChild);
      const consumed = next;
      next = next.nextElementSibling;
      consumed.remove();
    }
  }
}

function repairEvokerLayout(main: Element) {
  const evokerHeading = Array.from(main.querySelectorAll("h2")).find(
    (heading) => heading.textContent?.trim() === "Evoker",
  );
  if (!evokerHeading) return;
  const specs: Record<string, HTMLUListElement | null> = {};
  let cursor = evokerHeading.nextElementSibling;
  while (cursor && cursor.tagName !== "H2") {
    if (cursor.tagName === "H3") {
      specs[cursor.textContent?.trim() ?? ""] =
        cursor.nextElementSibling?.tagName === "UL"
          ? (cursor.nextElementSibling as HTMLUListElement)
          : null;
    }
    cursor = cursor.nextElementSibling;
  }
  const augmentation = specs.Augmentation;
  const preservation = specs.Preservation;
  if (!augmentation || !preservation) return;

  const movePrefixes = [
    "Inner Flame",
    "Spiritual Clarity",
    "Expanded Lungs",
    "Conduit of Flame",
    "Fulminous Roar",
    "Fluttering Seedlings",
    "Emerald Blossom and Fluttering Seedlings",
    "Consume Flame",
  ];
  const moved: HTMLLIElement[] = [];
  for (const item of Array.from(
    augmentation.querySelectorAll<HTMLLIElement>(":scope > li"),
  )) {
    const text = (item.textContent ?? "").replace(/^[🟢🔴🟡]\s*/, "").trim();
    if (movePrefixes.some((prefix) => text.startsWith(prefix))) {
      item.classList.remove("change-divider");
      moved.push(item);
    }
  }
  for (const label of Array.from(
    augmentation.querySelectorAll<HTMLLIElement>(
      ":scope > li.hero-subheading",
    ),
  )) {
    const text = label.textContent?.trim();
    if (text === "Preservation" || text === "Flameshaper") label.remove();
  }

  moved.sort((left, right) => {
    const position = (item: HTMLLIElement) => {
      const text = (item.textContent ?? "").replace(/^[🟢🔴🟡]\s*/, "").trim();
      return movePrefixes.findIndex((prefix) => text.startsWith(prefix));
    };
    return position(left) - position(right);
  });
  const flameshaperAt = moved.findIndex((item) =>
    (item.textContent ?? "")
      .replace(/^[🟢🔴🟡]\s*/, "")
      .trim()
      .startsWith("Expanded Lungs"),
  );
  const fragment = document.createDocumentFragment();
  moved.forEach((item, index) => {
    if (index === flameshaperAt) {
      const label = document.createElement("li");
      label.className = "hero-subheading change-divider";
      label.innerHTML =
        '<img class="wow-icon" src="https://bnetcmsus-a.akamaihd.net/cms/content_entry_media/ECZLVXUD45WA1723246975955.png" width="26" height="26" alt="Flameshaper icon" loading="lazy"> <strong>Flameshaper</strong>';
      fragment.appendChild(label);
    }
    fragment.appendChild(item);
  });
  preservation.prepend(fragment);
  preservation.querySelector(":scope > li")?.classList.remove("change-divider");
}

function simplifyChangeIndicators(main: Element) {
  for (const paragraph of Array.from(main.querySelectorAll("p"))) {
    const text = paragraph.textContent?.trim() ?? "";
    if (
      text ===
        "A streamlined PvE reference focused on final tuning, gameplay changes, talents, and quality-of-life updates." ||
      text.startsWith("Legend:")
    ) {
      paragraph.remove();
    }
  }

  const buffIcon =
    '<span class="change-indicator buff" role="img" aria-label="Buff">' +
    '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 1.5 2.5 7h3v7.5h5V7h3L8 1.5Z"/></svg>' +
    "</span>";
  const nerfIcon =
    '<span class="change-indicator nerf" role="img" aria-label="Nerf">' +
    '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="m8 14.5 5.5-5.5h-3V1.5h-5V9h-3L8 14.5Z"/></svg>' +
    "</span>";
  main.innerHTML = main.innerHTML
    .replaceAll("🟢", buffIcon)
    .replaceAll("🔴", nerfIcon)
    .replaceAll("🟡 ", "")
    .replaceAll("🟡", "");
}

function parseSections(html: string, links: WowheadLinks) {
  const document = new DOMParser().parseFromString(html, "text/html");
  const main = document.querySelector("main");
  if (!main) return { intro: "", sections: new Map<string, string>() };

  let linkClass = "";
  for (const child of Array.from(main.children)) {
    if (child.tagName === "H2") linkClass = child.textContent?.trim() ?? "";
    if (linkClass && linkClass !== "Class-wide changes") {
      addWowheadLinks(child, linkClass, links);
      addAutomaticWowheadLinks(child, linkClass, links);
    }
  }

  organizeSpecCards(main);
  repairEvokerLayout(main);
  simplifyChangeIndicators(main);

  const introNodes: Element[] = [];
  const sections = new Map<string, string>();
  let currentTitle = "";
  let currentNodes: Element[] = [];
  const save = () => {
    if (currentTitle)
      sections.set(
        currentTitle,
        currentNodes.map((node) => node.outerHTML).join(""),
      );
  };

  for (const node of Array.from(main.children)) {
    if (node.tagName === "H1") continue;
    if (node.tagName === "H2") {
      save();
      currentTitle = node.textContent?.trim() ?? "";
      currentNodes = [node];
    } else if (currentTitle) {
      currentNodes.push(node);
    } else {
      introNodes.push(node);
    }
  }
  save();
  return {
    intro: introNodes.map((node) => node.outerHTML).join(""),
    sections,
  };
}

export default function ChangeViewer({
  requestedClass,
}: {
  requestedClass?: string;
}) {
  const selected = classes.find(([slug]) => slug === requestedClass);
  const activeSlug = selected?.[0] as ClassSlug | undefined;
  const activeName = selected?.[1];
  const [source, setSource] = useState("");
  const [wowheadLinks, setWowheadLinks] = useState<WowheadLinks>({});
  const [linksLoaded, setLinksLoaded] = useState(false);
  const [error, setError] = useState(false);
  const navRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  useEffect(() => {
    Promise.all([
      fetch("/changes.html").then((response) => {
        if (!response.ok) throw new Error("Could not load changelog");
        return response.text();
      }),
      fetch("/wowhead-links.json").then((response) =>
        response.ok ? response.json() : {},
      ),
    ])
      .then(([html, links]) => {
        setSource(html);
        setWowheadLinks(links);
        setLinksLoaded(true);
      })
      .catch(() => setError(true));
  }, []);

  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    const updateArrows = () => {
      setCanScrollLeft(nav.scrollLeft > 4);
      setCanScrollRight(nav.scrollLeft + nav.clientWidth < nav.scrollWidth - 4);
    };
    updateArrows();
    nav.addEventListener("scroll", updateArrows, { passive: true });
    window.addEventListener("resize", updateArrows);
    return () => {
      nav.removeEventListener("scroll", updateArrows);
      window.removeEventListener("resize", updateArrows);
    };
  }, []);

  const scrollNav = (direction: -1 | 1) => {
    navRef.current?.scrollBy({
      left: direction * Math.min(420, navRef.current.clientWidth * 0.72),
      behavior: "smooth",
    });
  };

  const parsed = useMemo(
    () => (source && linksLoaded ? parseSections(source, wowheadLinks) : null),
    [linksLoaded, source, wowheadLinks],
  );
  const content = useMemo(() => {
    if (!parsed) return "";
    if (activeName) return parsed.sections.get(activeName) ?? "";
    return [...parsed.sections.values()].join("");
  }, [activeName, parsed]);

  useEffect(() => {
    if (!parsed) return;

    const tooltipWindow = window as typeof window & {
      whTooltips?: {
        colorLinks: boolean;
        iconSize: boolean;
        iconizeLinks: boolean;
        renameLinks: boolean;
      };
      WH?: {
        Tooltips?: {
          refreshLinks: (force?: boolean) => void;
        };
      };
    };
    tooltipWindow.whTooltips = {
      colorLinks: false,
      iconSize: true,
      iconizeLinks: false,
      renameLinks: false,
    };

    const refreshTooltips = () => {
      tooltipWindow.WH?.Tooltips?.refreshLinks(true);
    };
    const existingScript = document.querySelector<HTMLScriptElement>(
      'script[data-wowhead-tooltips="true"]',
    );
    if (existingScript) {
      requestAnimationFrame(refreshTooltips);
      window.setTimeout(refreshTooltips, 250);
      return;
    }
    const script = document.createElement("script");
    script.src = "https://wow.zamimg.com/js/tooltips.js";
    script.async = true;
    script.dataset.wowheadTooltips = "true";
    script.addEventListener("load", refreshTooltips, { once: true });
    document.body.appendChild(script);
  }, [content, parsed]);

  return (
    <>
      <header className="site-header">
        <div className="header-inner">
          <Link className="site-title" href="/">
            <span className="eyebrow">Midnight: Curse of Ula’tek</span>
            <span>12.1 Class Changes</span>
          </Link>
          <span className="header-note">PTR changelog</span>
        </div>
      </header>

      <nav className="class-nav" aria-label="Class navigation">
        <div className="nav-frame">
          <button
            className={`nav-arrow nav-arrow-left ${canScrollLeft ? "visible" : ""}`}
            type="button"
            onClick={() => scrollNav(-1)}
            aria-label="Show previous classes"
            tabIndex={canScrollLeft ? 0 : -1}
          >
            ‹
          </button>
          <div className="nav-inner" ref={navRef}>
            <Link className={`nav-link home-link ${!activeSlug ? "active" : ""}`} href="/">
              All Classes
            </Link>
            {classes.map(([slug, name, icon]) => (
              <Link
                className={`nav-link ${activeSlug === slug ? "active" : ""}`}
                href={`/${slug}`}
                key={slug}
                aria-current={activeSlug === slug ? "page" : undefined}
              >
                <img src={iconUrl(icon)} width="26" height="26" alt="" />
                <span>{name}</span>
              </Link>
            ))}
          </div>
          <button
            className={`nav-arrow nav-arrow-right ${canScrollRight ? "visible" : ""}`}
            type="button"
            onClick={() => scrollNav(1)}
            aria-label="Show more classes"
            tabIndex={canScrollRight ? 0 : -1}
          >
            ›
          </button>
        </div>
      </nav>

      <main className="changelog-shell">
        <section className="page-intro">
          <p className="kicker">{activeName ? "Class changelog" : "Complete changelog"}</p>
          <h1>{activeName ?? "All Class Changes"}</h1>
          {!activeName && parsed && (
            <div className="source-intro" dangerouslySetInnerHTML={{ __html: parsed.intro }} />
          )}
        </section>

        {error ? (
          <p className="status-message">The changelog could not be loaded. Please refresh the page.</p>
        ) : !parsed ? (
          <p className="status-message">Loading class changes…</p>
        ) : !content ? (
          <p className="status-message">That class page does not exist.</p>
        ) : (
          <article className="changelog" dangerouslySetInnerHTML={{ __html: content }} />
        )}
      </main>
      <footer><p>Midnight 12.1 consolidated PTR class changes.</p></footer>
    </>
  );
}
