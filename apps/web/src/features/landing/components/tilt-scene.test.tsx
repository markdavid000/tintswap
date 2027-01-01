import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { TiltScene } from "./tilt-scene";

function renderScene() {
  render(
    <TiltScene>
      <p>inside</p>
    </TiltScene>
  );
  const scene = screen.getByText("inside").parentElement;
  if (!scene) throw new Error("The tilt scene did not render.");
  scene.getBoundingClientRect = () => new DOMRect(0, 0, 200, 100);
  return scene;
}

describe("TiltScene", () => {
  it("tilts its cards toward the mouse and settles back when it leaves", () => {
    const scene = renderScene();
    fireEvent.pointerMove(scene, { pointerType: "mouse", clientX: 200, clientY: 0 });
    expect(scene.style.getPropertyValue("--tilt-x")).toBe("7.00deg");
    expect(scene.style.getPropertyValue("--tilt-y")).toBe("9.80deg");
    fireEvent.pointerLeave(scene);
    expect(scene.style.getPropertyValue("--tilt-x")).toBe("");
    expect(scene.style.getPropertyValue("--tilt-y")).toBe("");
  });

  it("keeps its resting tilt for touch", () => {
    const scene = renderScene();
    fireEvent.pointerMove(scene, { pointerType: "touch", clientX: 200, clientY: 0 });
    expect(scene.style.getPropertyValue("--tilt-x")).toBe("");
  });
});
