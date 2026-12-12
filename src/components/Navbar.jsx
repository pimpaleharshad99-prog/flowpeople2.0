// src/components/Navbar.jsx
import React, { useEffect, useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { ArrowUpRight, Menu, Moon, Sun, X } from "lucide-react";
import { FluxoraLogo } from "./BrandLogo";

const NAV_ITEMS = [
  { id: "top", label: "Home", hash: "#top" },
  { id: "services", label: "Services", hash: "#services" },
  { id: "products", label: "Products", hash: "#products" },
  { id: "vault", label: "Vault", to: "/vault" },
  { id: "about", label: "About", hash: "#about" },
  { id: "process", label: "Process", hash: "#process" },
  { id: "contact", label: "Contact", hash: "#contact" },
];

export default function Navbar() {
  const navigate = useNavigate();
  const location = useLocation();
  const [active, setActive] = useState("top");
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [theme, setTheme] = useState(() => {
    try {
      return localStorage.getItem("fluxora_theme") === "light" ? "light" : "dark";
    } catch {
      return "dark";
    }
  });

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem("fluxora_theme", theme);
    } catch {}
  }, [theme]);

  const toggleTheme = () => setTheme((t) => (t === "dark" ? "light" : "dark"));

  const isHome = location.pathname === "/";

  useEffect(() => {
    let ticking = false;
    const handleScroll = () => {
      if (!ticking) {
        window.requestAnimationFrame(() => {
          setScrolled(window.scrollY > 20);
          if (isHome) {
            const ids = ["contact", "process", "about", "services", "products", "top"];
            const y = window.scrollY + window.innerHeight * 0.35;
            for (const id of ids) {
              const el = document.getElementById(id);
              if (el && el.offsetTop <= y) {
                setActive(id);
                break;
              }
            }
          }
          ticking = false;
        });
        ticking = true;
      }
    };
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, [isHome]);

  useEffect(() => {
    if (!isHome) {
      if (location.pathname.startsWith("/about-fluxora")) setActive("about");
      else if (location.pathname.startsWith("/contact")) setActive("contact");
      else setActive("products");
    }
  }, [location.pathname, isHome]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const goToSection = (item) => {
    setOpen(false);
    setActive(item.id);
    if (item.to) {
      navigate(item.to);
      return;
    }
    if (isHome) {
      if (item.id === "top") {
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }
      const el = document.getElementById(item.id);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "start" });
        return;
      }
    }
    navigate(`/${item.hash}`);
  };

  const handleStartProject = () => {
    setOpen(false);
    if (isHome) {
      const el = document.getElementById("contact");
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "start" });
        return;
      }
    }
    navigate("/#contact");
  };

  return (
    <header className="fixed inset-x-0 top-0 z-50 transition-all duration-300">
      <nav
        aria-label="Main"
        style={
          scrolled
            ? {
                backgroundColor: "var(--fx-nav-scroll)",
                borderBottomColor: "var(--fx-line)",
              }
            : undefined
        }
        className={`w-full transition-all duration-300 ${
          scrolled
            ? "backdrop-blur-xl border-b shadow-[0_8px_32px_rgba(0,0,0,0.18)]"
            : "bg-transparent border-b border-transparent"
        }`}
      >
        <div className="mx-auto flex h-16 w-[min(1180px,92%)] items-center justify-between gap-4">
          {/* Left: Fluxora Company Brand */}
          <Link
            to="/"
            onClick={() => {
              setOpen(false);
              if (isHome) window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            className="flex shrink-0 items-center transition hover:opacity-90"
            aria-label="Fluxora home"
          >
            <FluxoraLogo size={22} />
          </Link>

          {/* Center: Desktop Navigation Links */}
          <ul className="hidden items-center gap-7 md:flex">
            {NAV_ITEMS.map((item) => {
              const isActive = item.to
                ? location.pathname.startsWith(item.to)
                : active === item.id && !location.pathname.startsWith("/vault");
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => goToSection(item)}
                    aria-current={isActive ? "page" : undefined}
                    style={{ color: isActive ? "var(--fx-tx)" : "var(--fx-mu)" }}
                    className="text-[14px] font-medium transition-colors duration-150 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4cc9f0] rounded hover:opacity-80"
                  >
                    {item.label}
                  </button>
                </li>
              );
            })}
          </ul>

          {/* Right: Theme Toggle, Start a Project CTA & Mobile Menu Toggle */}
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
              title={theme === "dark" ? "Light mode" : "Dark mode"}
              style={{ color: "var(--fx-tx)", borderColor: "var(--fx-line)" }}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border transition hover:opacity-80 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4cc9f0] cursor-pointer"
            >
              {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
            </button>

            <button
              type="button"
              onClick={handleStartProject}
              style={{ backgroundColor: "var(--fx-btn-bg)", color: "var(--fx-btn-tx)" }}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-[14px] font-medium transition duration-150 hover:opacity-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] cursor-pointer"
            >
              <span>Start a Project</span>
            </button>

            <button
              type="button"
              onClick={() => setOpen((o) => !o)}
              aria-expanded={open}
              aria-controls="mobile-menu"
              aria-label={open ? "Close menu" : "Open menu"}
              style={{ color: "var(--fx-tx)" }}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full transition hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#4cc9f0] cursor-pointer md:hidden"
            >
              {open ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>

        {/* Responsive Mobile Drawer */}
        {open && (
          <div
            id="mobile-menu"
            style={{
              backgroundColor: "var(--fx-bg)",
              borderTopColor: "var(--fx-line)",
            }}
            className="border-t px-5 py-4 backdrop-blur-2xl md:hidden"
          >
            <ul className="space-y-1">
              {NAV_ITEMS.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => goToSection(item)}
                    style={{
                      backgroundColor: active === item.id ? "var(--fx-s2)" : "transparent",
                      color: active === item.id ? "var(--fx-tx)" : "var(--fx-mu)",
                    }}
                    className="flex w-full items-center justify-between rounded-lg px-3.5 py-2.5 text-left text-[15px] font-medium transition-colors cursor-pointer hover:opacity-85"
                  >
                    <span>{item.label}</span>
                  </button>
                </li>
              ))}
            </ul>

            <div className="mt-3 border-t pt-3" style={{ borderTopColor: "var(--fx-line)" }}>
              <div className="px-3.5 pb-2 text-xs font-semibold" style={{ color: "var(--fx-mu)" }}>
                FlowPeople
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Link
                  to="/flowpeople#features"
                  onClick={() => setOpen(false)}
                  style={{
                    backgroundColor: "var(--fx-s1)",
                    borderColor: "var(--fx-line)",
                    color: "var(--fx-tx)",
                  }}
                  className="rounded-lg border px-3 py-2 text-[13px] font-medium hover:opacity-85"
                >
                  Features
                </Link>
                <Link
                  to="/flowpeople#pricing"
                  onClick={() => setOpen(false)}
                  style={{
                    backgroundColor: "var(--fx-s1)",
                    borderColor: "var(--fx-line)",
                    color: "var(--fx-tx)",
                  }}
                  className="rounded-lg border px-3 py-2 text-[13px] font-medium hover:opacity-85"
                >
                  Pricing
                </Link>
              </div>
            </div>

            <button
              type="button"
              onClick={handleStartProject}
              style={{ backgroundColor: "var(--fx-btn-bg)", color: "var(--fx-btn-tx)" }}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-lg px-5 py-2.5 text-[14px] font-semibold transition hover:opacity-90 cursor-pointer"
            >
              <span>Start a Project</span>
              <ArrowUpRight size={16} />
            </button>
          </div>
        )}
      </nav>
    </header>
  );
}
