import AddVideoDialog from "./AddVideoDialog.jsx";
import TopicManagerDialog from "./TopicManagerDialog.jsx";
import CuratePendingButton from "../../ai-agent/components/CuratePendingButton.jsx";

export default function VideoLibraryAdminActions({
  createTopicMutation,
  createVideoMutation,
  deleteTopicMutation,
  reorderTopicsMutation,
  onVideoCreated,
  topics,
  updateTopicMutation,
}) {
  return (
    <div className="flex flex-wrap justify-end gap-2">
      <CuratePendingButton />
      <TopicManagerDialog
        createTopicMutation={createTopicMutation}
        deleteTopicMutation={deleteTopicMutation}
        reorderTopicsMutation={reorderTopicsMutation}
        topics={topics}
        updateTopicMutation={updateTopicMutation}
      />
      <AddVideoDialog
        createVideoMutation={createVideoMutation}
        onVideoCreated={onVideoCreated}
        topics={topics}
      />
    </div>
  );
}
