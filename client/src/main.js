import Phaser from "phaser";
import "./style.css";

class EmptyScene extends Phaser.Scene {
  constructor() {
    super("EmptyScene");
  }
}

new Phaser.Game({
  type: Phaser.AUTO,
  parent: "game",
  width: 800,
  height: 600,
  backgroundColor: "#1f2937",
  scene: [EmptyScene],
});
