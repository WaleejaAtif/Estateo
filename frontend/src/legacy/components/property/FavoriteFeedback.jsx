export default function FavoriteFeedback({ message }) {
  if (!message) return null;

  return (
    <p className="tn-favorite-feedback" role="alert">
      {message}
    </p>
  );
}
