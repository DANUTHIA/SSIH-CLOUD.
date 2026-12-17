import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import DatasetFormatPicker from "./DatasetFormatPicker";

describe("DatasetFormatPicker", () => {
  it("renders grouped options and filters them without an undefined options list", () => {
    render(
      <DatasetFormatPicker
        id="dataset-format"
        label="Data format"
        value=""
        onChange={vi.fn()}
        placeholder="All formats"
      />,
    );

    const select = screen.getByRole("combobox", { name: "Data format" });
    expect(within(select).getAllByRole("option")).toHaveLength(54);

    fireEvent.change(screen.getByRole("searchbox", { name: "Search data format" }), {
      target: { value: "step" },
    });

    expect(within(select).getAllByRole("option").map((option) => option.textContent)).toEqual([
      "All formats",
      "STEP",
    ]);
    expect(select.querySelector("optgroup")?.getAttribute("label")).toBe("CAD/BIM");
  });
});
