// Dibujo del icono (pelota sobre fondo verde) para next/og. Solo estilos en línea.
export function AppIcon({ size }: { size: number }) {
  const ball = Math.round(size * 0.56);
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "#2e7d32",
      }}
    >
      <div
        style={{
          width: ball,
          height: ball,
          borderRadius: "50%",
          background: "#d7f04a",
          display: "flex",
          position: "relative",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            position: "absolute",
            width: ball,
            height: ball,
            left: -ball * 0.62,
            top: 0,
            borderRadius: "50%",
            border: `${Math.max(2, Math.round(size * 0.025))}px solid #ffffff`,
          }}
        />
        <div
          style={{
            position: "absolute",
            width: ball,
            height: ball,
            left: ball * 0.62,
            top: 0,
            borderRadius: "50%",
            border: `${Math.max(2, Math.round(size * 0.025))}px solid #ffffff`,
          }}
        />
      </div>
    </div>
  );
}
