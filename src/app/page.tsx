"use client";

import { useState, useEffect, useCallback } from "react";
import dynamic from "next/dynamic";

const OntologyFlowCanvas = dynamic(
  () => import("./components/OntologyFlowCanvas"),
  {
    ssr: false,
    loading: () => (
      <div className="w-full h-full bg-[#0f0f13] flex items-center justify-center">
        <div className="text-white/20 text-sm animate-pulse">
          Loading Ontology...
        </div>
      </div>
    ),
  }
);

export default function Home() {
  const [activeOntologyId, setActiveOntologyId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    fetch("/api/registry")
      .then((res) => res.json())
      .then((data) => {
        if (data.registry?.activeOntologyId) {
          setActiveOntologyId(data.registry.activeOntologyId);
        }
      })
      .catch((err) => {
        console.error("Failed to load registry:", err);
      })
      .finally(() => {
        setIsLoading(false);
      });
  }, []);

  const handleUpdatePosition = useCallback(
    async (id: string, x: number, y: number) => {
      try {
        await fetch(`/api/instances/${id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ positionX: x, positionY: y }),
        });
      } catch (err) {
        console.error("Failed to update position:", err);
      }
    },
    []
  );

  if (isLoading) {
    return (
      <main className="w-full h-full bg-[#0f0f13] flex items-center justify-center">
        <div className="text-white/20 text-sm animate-pulse">
          Loading Ontology...
        </div>
      </main>
    );
  }

  if (!activeOntologyId) {
    return (
      <main className="w-full h-full bg-[#0f0f13] flex items-center justify-center">
        <div className="text-center">
          <div className="text-white/40 text-lg font-medium mb-2">
            No Ontology Found
          </div>
          <div className="text-white/20 text-sm">
            Create an ontology to get started
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="w-full h-full">
      <OntologyFlowCanvas
        ontologyId={activeOntologyId}
        onUpdateInstancePosition={handleUpdatePosition}
      />
    </main>
  );
}
