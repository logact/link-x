"use client";

import { useState, useCallback, useRef, useEffect, useMemo } from "react";
import type { OntologyClass, Instance, OntologyProperty } from "../lib/ontologyTypes";

interface QuickCaptureOntologyProps {
  onCreateInstance: (label: string, classId: string) => void;
  onLinkInstances: (sourceId: string, targetId: string, propertyId: string) => void;
  onCreateClass: (label: string) => void;
  classes: OntologyClass[];
  instances: Instance[];
  properties: OntologyProperty[];
}

type CommandType = "instance" | "link" | "class";

interface CommandDef {
  key: CommandType;
  label: string;
  description: string;
}

const COMMANDS: CommandDef[] = [
  { key: "instance", label: "/instance", description: 'Create instance: /instance "Label" :ClassName' },
  { key: "link", label: "/link", description: 'Link instances: /link @Instance1 "propertyLabel" @Instance2' },
  { key: "class", label: "/class", description: 'Create class: /class "Label"' },
];

export default function QuickCaptureOntology({
  onCreateInstance,
  onLinkInstances,
  onCreateClass,
  classes,
  instances,
  properties,
}: QuickCaptureOntologyProps) {
  const [value, setValue] = useState("");
  const [isFocused, setIsFocused] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [dropdownItems, setDropdownItems] = useState<string[]>([]);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Parse the current command context
  const { command } = useMemo(() => {
    const trimmed = value.trim();
    if (!trimmed.startsWith("/")) return { command: null };

    const parts = trimmed.split(/\s+/);
    const cmd = parts[0].slice(1) as CommandType;
    return {
      command: COMMANDS.find((c) => c.key === cmd)?.key || null,
    };
  }, [value]);

  // Check if cursor is after @ for mention autocomplete
  const getMentionContext = useCallback(() => {
    const input = inputRef.current;
    if (!input) return null;

    const cursorPos = input.selectionStart || 0;
    const textBeforeCursor = value.slice(0, cursorPos);

    const lastAtIndex = textBeforeCursor.lastIndexOf("@");
    if (lastAtIndex === -1) return null;

    const textAfterAt = textBeforeCursor.slice(lastAtIndex + 1);
    if (textAfterAt.includes(" ")) return null;

    return {
      query: textAfterAt.toLowerCase(),
      startIndex: lastAtIndex,
      endIndex: cursorPos,
    };
  }, [value]);

  // Check if cursor is after : for class autocomplete
  const getClassContext = useCallback(() => {
    const input = inputRef.current;
    if (!input) return null;

    const cursorPos = input.selectionStart || 0;
    const textBeforeCursor = value.slice(0, cursorPos);

    const lastColonIndex = textBeforeCursor.lastIndexOf(":");
    if (lastColonIndex === -1) return null;

    const textAfterColon = textBeforeCursor.slice(lastColonIndex + 1);
    if (textAfterColon.includes(" ")) return null;

    return {
      query: textAfterColon.toLowerCase(),
      startIndex: lastColonIndex,
      endIndex: cursorPos,
    };
  }, [value]);

  // Check if we should show command autocomplete
  const getCommandContext = useCallback(() => {
    const input = inputRef.current;
    if (!input) return null;

    const cursorPos = input.selectionStart || 0;
    const textBeforeCursor = value.slice(0, cursorPos);

    if (textBeforeCursor === "/") {
      return { query: "", startIndex: 0, endIndex: 1 };
    }

    return null;
  }, [value]);

  // Update dropdown based on context
  useEffect(() => {
    if (!isFocused) {
      setDropdownOpen(false);
      return;
    }

    const mentionContext = getMentionContext();
    const classContext = getClassContext();
    const commandContext = getCommandContext();

    if (commandContext) {
      setDropdownItems(COMMANDS.map((c) => `${c.label} — ${c.description}`));
      setSelectedIndex(0);
      setDropdownOpen(true);
      return;
    }

    if (classContext) {
      const matches = classes
        .filter((c) => c.label.toLowerCase().includes(classContext.query))
        .map((c) => `${c.label}`);
      setDropdownItems(matches);
      setSelectedIndex(0);
      setDropdownOpen(matches.length > 0);
      return;
    }

    if (mentionContext) {
      const matches = instances
        .filter((n) => n.label.toLowerCase().includes(mentionContext.query))
        .map((n) => `${n.label}`);
      setDropdownItems(matches);
      setSelectedIndex(0);
      setDropdownOpen(matches.length > 0);
      return;
    }

    setDropdownOpen(false);
  }, [value, isFocused, classes, instances, getMentionContext, getClassContext, getCommandContext]);

  // Handle keyboard navigation in dropdown
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (!dropdownOpen) {
        if (e.key === "Escape") {
          setError(null);
        }
        return;
      }

      if (e.key === "ArrowDown") {
        e.preventDefault();
        setSelectedIndex((prev) => (prev + 1) % dropdownItems.length);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setSelectedIndex((prev) => (prev - 1 + dropdownItems.length) % dropdownItems.length);
      } else if (e.key === "Enter" || e.key === "Tab") {
        e.preventDefault();
        selectDropdownItem(selectedIndex);
      } else if (e.key === "Escape") {
        setDropdownOpen(false);
      }
    },
    [dropdownOpen, dropdownItems, selectedIndex]
  );

  const selectDropdownItem = useCallback(
    (index: number) => {
      const item = dropdownItems[index];
      if (!item) return;

      const mentionContext = getMentionContext();
      const classContext = getClassContext();
      const commandContext = getCommandContext();

      if (commandContext) {
        const cmd = COMMANDS[index];
        if (cmd) {
          setValue(cmd.label + " ");
        }
      } else if (classContext) {
        const newValue =
          value.slice(0, classContext.startIndex) + ":" + item + " " + value.slice(classContext.endIndex);
        setValue(newValue);
      } else if (mentionContext) {
        const newValue =
          value.slice(0, mentionContext.startIndex) + "@" + item + " " + value.slice(mentionContext.endIndex);
        setValue(newValue);
      }

      setDropdownOpen(false);
      inputRef.current?.focus();
    },
    [dropdownItems, getMentionContext, getClassContext, getCommandContext, value]
  );

  // Parse and execute command
  const executeCommand = useCallback(
    (text: string) => {
      const trimmed = text.trim();
      if (!trimmed) return;

      setError(null);

      // Check for command prefix
      if (!trimmed.startsWith("/")) {
        setError("Commands must start with / (try /instance, /link, or /class)");
        return;
      }

      const parts = trimmed.split(/\s+/);
      const cmd = parts[0].slice(1);

      if (cmd === "instance") {
        // Parse: /instance "Label" :ClassName
        const labelMatch = trimmed.match(/"([^"]*)"/);
        if (!labelMatch) {
          setError('Usage: /instance "Label" :ClassName');
          return;
        }
        const label = labelMatch[1];
        const classMatch = trimmed.match(/:(\S+)/);
        const className = classMatch ? classMatch[1] : null;

        let classId = "";
        if (className) {
          const cls = classes.find(
            (c) => c.label.toLowerCase() === className.toLowerCase()
          );
          if (cls) {
            classId = cls.id;
          } else {
            setError(`Class "${className}" not found`);
            return;
          }
        }

        if (!label) {
          setError("Instance label is required");
          return;
        }

        onCreateInstance(label, classId);
        return;
      }

      if (cmd === "link") {
        // Parse: /link @Instance1 "propertyLabel" @Instance2
        const mentionRegex = /@([^\s@]+(?:\s+[^\s@]+)*)/g;
        const mentions: string[] = [];
        let match;
        while ((match = mentionRegex.exec(trimmed)) !== null) {
          mentions.push(match[1].trim());
        }

        if (mentions.length < 2) {
          setError('Link command requires two @mentions: /link @Instance1 "property" @Instance2');
          return;
        }

        const sourceInstance = instances.find(
          (i) => i.label.toLowerCase() === mentions[0].toLowerCase()
        );
        const targetInstance = instances.find(
          (i) => i.label.toLowerCase() === mentions[1].toLowerCase()
        );

        if (!sourceInstance) {
          setError(`Instance "${mentions[0]}" not found`);
          return;
        }
        if (!targetInstance) {
          setError(`Instance "${mentions[1]}" not found`);
          return;
        }

        // Extract property label between mentions
        const firstMentionIndex = trimmed.indexOf("@" + mentions[0]);
        const secondMentionIndex = trimmed.indexOf("@" + mentions[1], firstMentionIndex + 1);
        const propLabel = trimmed
          .slice(firstMentionIndex + mentions[0].length + 1, secondMentionIndex)
          .trim()
          .replace(/^"/, "")
          .replace(/"$/, "");

        // Find matching property
        let propertyId = "";
        if (propLabel) {
          const prop = properties.find(
            (p) =>
              p.label.toLowerCase() === propLabel.toLowerCase() &&
              p.propertyType === "object"
          );
          if (prop) {
            propertyId = prop.id;
          }
        }

        onLinkInstances(sourceInstance.id, targetInstance.id, propertyId);
        return;
      }

      if (cmd === "class") {
        // Parse: /class "Label"
        const labelMatch = trimmed.match(/"([^"]*)"/);
        const label = labelMatch ? labelMatch[1] : trimmed.slice(parts[0].length).trim();

        if (!label) {
          setError('Usage: /class "Label"');
          return;
        }

        onCreateClass(label);
        return;
      }

      setError(`Unknown command: /${cmd}. Use /instance, /link, or /class`);
    },
    [onCreateInstance, onLinkInstances, onCreateClass, classes, instances, properties]
  );

  const handleSubmit = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      if (dropdownOpen) {
        selectDropdownItem(selectedIndex);
        return;
      }
      const trimmed = value.trim();
      if (trimmed) {
        executeCommand(trimmed);
        if (!error) {
          setValue("");
        }
      }
    },
    [value, dropdownOpen, selectedIndex, selectDropdownItem, executeCommand, error]
  );

  // Keyboard shortcut: Cmd/Ctrl + Enter to focus input
  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", handleGlobalKeyDown);
    return () => window.removeEventListener("keydown", handleGlobalKeyDown);
  }, []);

  // Click outside to close dropdown
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <div ref={containerRef} className="absolute bottom-5 left-1/2 -translate-x-1/2 z-10 w-[90vw] max-w-[500px]">
      <form
        onSubmit={handleSubmit}
        className={`
          flex items-center gap-3
          bg-[#1a1a24]/90 backdrop-blur-md
          border rounded-2xl px-5 py-3
          transition-all duration-300 ease-out
          ${isFocused ? "border-white/20 shadow-[0_0_30px_rgba(255,255,255,0.05)]" : "border-[#2a2a3a]/80"}
          ${error ? "border-red-500/40" : ""}
        `}
      >
        <div className="flex-shrink-0 w-6 h-6 rounded-full bg-white/5 flex items-center justify-center">
          <span className="text-white/30 text-xs">+</span>
        </div>
        <input
          ref={inputRef}
          type="text"
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            setError(null);
          }}
          onFocus={() => setIsFocused(true)}
          onBlur={() => {
            setTimeout(() => setIsFocused(false), 150);
          }}
          onKeyDown={handleKeyDown}
          placeholder="Capture... (type / for commands)"
          className="
            flex-1 bg-transparent text-sm text-white/80 placeholder:text-white/20
            outline-none border-none
          "
        />
        <kbd className="hidden sm:inline-flex items-center gap-0.5 text-[10px] text-white/15 bg-white/5 rounded px-1.5 py-0.5">
          <span>Return</span>
        </kbd>
        {value.trim() && (
          <button
            type="submit"
            className="flex-shrink-0 text-xs bg-white/10 hover:bg-white/20 text-white/70 hover:text-white rounded-lg px-3 py-1.5 transition-colors cursor-pointer"
          >
            {dropdownOpen ? "Select" : "Add"}
          </button>
        )}
      </form>

      {/* Error message */}
      {error && (
        <div className="mt-2 px-4 py-2 rounded-lg bg-red-500/10 border border-red-500/20 text-xs text-red-300">
          {error}
        </div>
      )}

      {/* Autocomplete dropdown */}
      {dropdownOpen && dropdownItems.length > 0 && (
        <div className="absolute bottom-full left-0 right-0 mb-2 bg-[#1a1a24]/95 backdrop-blur-md border border-[#2a2a3a] rounded-xl overflow-hidden shadow-lg max-h-[200px] overflow-y-auto">
          {dropdownItems.map((item, index) => (
            <button
              key={index}
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                selectDropdownItem(index);
              }}
              className={`w-full text-left px-4 py-2.5 text-sm transition-colors cursor-pointer ${
                index === selectedIndex
                  ? "bg-white/10 text-white/90"
                  : "text-white/60 hover:bg-white/5 hover:text-white/80"
              }`}
            >
              {item}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
