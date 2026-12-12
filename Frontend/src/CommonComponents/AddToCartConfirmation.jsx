import { useContext, useEffect } from "react";
import { ShoppingCart } from "lucide-react";
import { StoreContext } from "../PrivateRouter/StoreContext";

const AddToCartConfirmation = () => {
  const { pendingCartConfirmation, resolveCartConfirmation } = useContext(StoreContext);

  useEffect(() => {
    if (!pendingCartConfirmation) return undefined;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const handleKeyDown = (event) => {
      if (event.key === "Escape") resolveCartConfirmation(false);
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [pendingCartConfirmation, resolveCartConfirmation]);

  if (!pendingCartConfirmation) return null;

  return (
    <div
      className="fixed inset-0 z-[1000000] flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) resolveCartConfirmation(false);
      }}
    >
      <section
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="add-to-cart-title"
        aria-describedby="add-to-cart-description"
        className="w-full max-w-sm rounded-2xl border border-[#ece4d8] bg-white p-5 shadow-2xl"
      >
        <div className="flex items-start gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#edf7f1] text-[#1a3c36]">
            <ShoppingCart className="h-5 w-5" />
          </span>
          <div>
            <h2 id="add-to-cart-title" className="text-base font-black text-[#1d2925]">Add to cart?</h2>
            <p id="add-to-cart-description" className="mt-1 text-sm leading-5 text-[#777]">
              Add “{pendingCartConfirmation.name}” (×{pendingCartConfirmation.quantity}) to your cart?
            </p>
            {pendingCartConfirmation.total > 0 && (
              <p className="mt-2 text-sm font-bold text-[#1a3c36]">
                ₹{Number(pendingCartConfirmation.total).toLocaleString("en-IN")}
              </p>
            )}
          </div>
        </div>
        <div className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            onClick={() => resolveCartConfirmation(false)}
            className="min-h-10 rounded-xl border border-[#dfe2e5] px-4 py-2 text-sm font-semibold text-[#52615b] transition hover:bg-[#f7f8f6]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => resolveCartConfirmation(true)}
            className="min-h-10 rounded-xl bg-[#173b35] px-4 py-2 text-sm font-bold text-white transition hover:bg-[#214a42]"
          >
            Add to cart
          </button>
        </div>
      </section>
    </div>
  );
};

export default AddToCartConfirmation;
