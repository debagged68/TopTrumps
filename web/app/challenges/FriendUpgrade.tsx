import Link from 'next/link';

export default function FriendUpgrade() {
  return (
    <div className="person-upsell friend-upgrade">
      <p role="status"><strong>You’ve used your free friend challenge.</strong></p>
      <Link className="button-link" href="/packs#person-access">
        Unlock every character & unlimited challenges · £3.50
      </Link>
    </div>
  );
}
