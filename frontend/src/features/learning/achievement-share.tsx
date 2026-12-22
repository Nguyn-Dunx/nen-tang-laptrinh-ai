"use client";

import { Share2 } from "lucide-react";
import Image from "next/image";
import { useEffect, useId, useRef, useState } from "react";
import { achievementCardSize, createAchievementCard } from "./achievement-card";
import styles from "./achievement-share.module.css";

export function AchievementShare({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        className="button button-secondary"
        aria-label={`Chia sẻ ${title}`}
        onClick={() => setOpen(true)}
      >
        <Share2 size={15} aria-hidden="true" /> Chia sẻ
      </button>
      {open && (
        <SharePreview
          title={title}
          description={description}
          close={() => setOpen(false)}
        />
      )}
    </>
  );
}

function SharePreview({
  title,
  description,
  close,
}: {
  title: string;
  description: string;
  close: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const id = useId();
  const [card, setCard] = useState<{ url: string; file: File }>();
  const [message, setMessage] = useState("");

  useEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal();
  }, []);

  useEffect(() => {
    let cancelled = false;
    let url: string | undefined;
    void createAchievementCard(title, description).then((image) => {
      if (cancelled) return;
      if (!image) {
        setMessage("Chưa tạo được ảnh huy hiệu.");
        return;
      }
      url = URL.createObjectURL(image);
      setCard({
        url,
        file: new File([image], "edusky-huy-hieu.png", { type: "image/png" }),
      });
    });
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [title, description]);

  const shareData = card && { files: [card.file], title: `EduSky · ${title}` };
  const canShare = shareData && navigator.canShare?.(shareData);

  return (
    <dialog
      ref={dialog}
      className={styles.dialog}
      aria-labelledby={id}
      onClose={close}
    >
      <h3 id={id}>Xem trước thẻ chia sẻ</h3>
      {card ? (
        <Image
          src={card.url}
          alt={`EduSky. ${title}. ${description}`}
          {...achievementCardSize}
          unoptimized
        />
      ) : (
        !message && <p role="status">Đang tạo ảnh huy hiệu…</p>
      )}
      {message && <p role="status">{message}</p>}
      <div className={styles.actions}>
        <button
          type="button"
          className="button button-secondary"
          onClick={() => dialog.current?.close()}
        >
          Đóng
        </button>
        {card && (
          <a
            className="button button-secondary"
            href={card.url}
            download={card.file.name}
          >
            Tải ảnh
          </a>
        )}
        {canShare && (
          <button
            type="button"
            className="button button-primary"
            onClick={async () => {
              try {
                await navigator.share(shareData);
              } catch (error) {
                if (!(
                  error instanceof DOMException && error.name === "AbortError"
                )) {
                  setMessage(
                    "Chưa chia sẻ được ảnh. Bạn có thể tải ảnh xuống.",
                  );
                }
              }
            }}
          >
            Chia sẻ ảnh
          </button>
        )}
      </div>
    </dialog>
  );
}
