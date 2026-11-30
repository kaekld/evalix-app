"use client";

import { useEffect, useState } from "react";

const slides = [
  {
    title: "Colabora y aprende",
    description:
      "Comparte evaluaciones, comentarios y resultados con tu equipo en un mismo espacio de trabajo.",
  },
  {
    title: "Aprende con datos",
    description:
      "Analiza el progreso de cada persona y detecta oportunidades de mejora a tiempo.",
  },
  {
    title: "Crece a tu ritmo",
    description:
      "Evaluaciones y contenidos adaptados a las necesidades de cada estudiante.",
  },
];

export default function Carousel() {
  const [activeSlide, setActiveSlide] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setActiveSlide((current) => (current + 1) % slides.length);
    }, 5000);

    return () => clearInterval(timer);
  }, [activeSlide]);

  const slide = slides[activeSlide];

  return (
    <section className="relative hidden w-2/5 overflow-hidden bg-slate-900 lg:flex">
      {/* Contenido y navegación */}
      <div className="relative z-10 flex h-full w-full flex-col justify-between p-12 text-white">
        <div className="flex items-center gap-2 text-sm font-semibold uppercase tracking-[0.2em] text-white">
          <span className="h-1.5 w-1.5 rounded-full bg-white" />
          EVALIX
        </div>

        <div className="flex flex-1 flex-col justify-center">
          <div
            key={activeSlide}
            className="animate-fade-in flex flex-col items-start"
          >
            <h2 className="max-w-md text-5xl font-bold leading-[1.1] tracking-tight text-white">
              {slide.title}
            </h2>
            <p className="mt-6 max-w-md text-lg leading-8 text-white">
              {slide.description}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2" aria-hidden>
          {slides.map((item, index) => (
            <span
              key={item.title}
              className={`h-1.5 rounded-full transition-all duration-300 ${
                index === activeSlide ? "w-8 bg-white" : "w-2.5 bg-slate-600"
              }`}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
