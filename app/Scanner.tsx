"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import styles from "./checker.module.css";

interface DetectorLike {
  detect(source: HTMLVideoElement): Promise<{ rawValue: string }[]>;
}
type DetectorClass = new (options: { formats: string[] }) => DetectorLike;

interface Props {
  onCode(code: string): void;
  onClose(): void;
}

const CAMERA: MediaStreamConstraints = { video: { facingMode: "environment" }, audio: false };

function cameraError(error: unknown): string {
  const name = error instanceof DOMException ? error.name : "";
  if (name === "NotAllowedError") return "カメラの使用が許可されませんでした。番号を手で入れるか、成分表示を貼ってください。";
  if (name === "NotFoundError" || name === "OverconstrainedError") return "この端末にはカメラが見つかりませんでした。番号を手で入れてください。";
  return "カメラを起動できませんでした。番号を手で入れてください。";
}

/** カメラでバーコードを読む。開いたときにだけ読み込まれる。 */
export default function Scanner({ onCode, onClose }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const foundRef = useRef<string | null>(null);
  const [message, setMessage] = useState("カメラを起動しています…");

  const finish = useEffectEvent(() => {
    onClose();
    if (foundRef.current) onCode(foundRef.current);
  });

  useEffect(() => {
    const dialog = dialogRef.current;
    const video = videoRef.current;
    if (!dialog || !video) return;
    if (!dialog.open) dialog.showModal();

    let stopped = false;
    let stop = () => {};
    let timer: ReturnType<typeof setTimeout> | undefined;

    const found = (raw: string) => {
      const code = raw.trim();
      if (stopped || !/^\d{8,14}$/.test(code)) return;
      stopped = true;
      foundRef.current = code;
      // close() にすると、開く前にいたボタンへフォーカスが戻る。
      dialog.close();
    };

    (async () => {
      try {
        const Detector = (window as unknown as { BarcodeDetector?: DetectorClass }).BarcodeDetector;
        if (Detector) {
          const stream = await navigator.mediaDevices.getUserMedia(CAMERA);
          stop = () => stream.getTracks().forEach((track) => track.stop());
          if (stopped) return stop();
          video.srcObject = stream;
          await video.play();
          const detector = new Detector({ formats: ["ean_13", "ean_8", "upc_a", "upc_e"] });
          const tick = async () => {
            if (stopped) return;
            try {
              const codes = await detector.detect(video);
              if (codes[0]) return found(codes[0].rawValue);
            } catch {
              // 1コマ読めなかっただけなので、次のコマでもう一度。
            }
            timer = setTimeout(tick, 250);
          };
          tick();
        } else {
          // BarcodeDetector の無いブラウザー（Windows の Chrome、iPhone の Safari など）だけ、読み取りの部品を取りに行く。
          const { BrowserMultiFormatReader } = await import("@zxing/browser");
          const reader = new BrowserMultiFormatReader();
          const controls = await reader.decodeFromConstraints(CAMERA, video, (result) => {
            if (result) found(result.getText());
          });
          stop = () => controls.stop();
          if (stopped) return stop();
        }
        setMessage("バーコードを枠の中に写してください。読めたら自動で調べます。");
      } catch (error) {
        setMessage(cameraError(error));
      }
    })();

    return () => {
      stopped = true;
      clearTimeout(timer);
      stop();
    };
  }, []);

  return (
    <dialog
      ref={dialogRef}
      className={styles.scanner}
      aria-labelledby="scanner-title"
      onClose={finish}
      {...({ closedby: "any" } as object)}
    >
      <h2 id="scanner-title" className={styles.scannerTitle}>
        カメラでバーコードを読む
      </h2>
      <div className={styles.scannerView}>
        <video ref={videoRef} className={styles.scannerVideo} muted playsInline />
      </div>
      <p className={styles.scannerMessage} role="status">
        {message}
      </p>
      <form method="dialog">
        <button className={styles.ghostButton}>やめる</button>
      </form>
    </dialog>
  );
}
